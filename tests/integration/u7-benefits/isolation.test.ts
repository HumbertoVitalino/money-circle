import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError } from "../support/db";
import { arrangeSplitCasa, type SplitMember } from "../support/income-split";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";
import { todaySp } from "../support/cards";
import { archiveAs, balancesAs, createBenefitAs, rechargeAs, usageAs } from "../support/benefits";

// Intent 261206, U7 (AC7.1.1, AC7.1.2; BR4.1; NFR2.44, NFR2.45): Rafa, of the same Casa, and a
// person from outside neither read nor change Ana's benefits and recharges; a recharge on Ana's
// benefit fails; the restricted functions answer them nothing of Ana.
const admin = adminSql();
const appServer = appServerSql();

let ana: SplitMember;
let rafa: SplitMember;
let outsider: NamedPerson;
let benefitId: string;
let rechargeId: string;
let today: string;

async function benefitRow() {
  const [row] = await admin<{ name: string; archived: boolean; recharges: number }[]>`
    select b.name, b.archived_at is not null as archived,
           (select count(*)::int from app.benefit_recharge r where r.benefit_id = b.id) as recharges
    from app.benefit b where b.id = ${benefitId}`;
  return row!;
}

beforeAll(async () => {
  const casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Rafa"]);
  [ana, rafa] = casa.members as [SplitMember, SplitMember];
  outsider = await arrangeNamedPerson(appServer, admin, "x", "Bia");
  today = await todaySp(admin);
  benefitId = await createBenefitAs(appServer, ana.person.id, "vr", "VR Empresa");
  rechargeId = await rechargeAs(appServer, ana.person.id, benefitId, {
    amountCents: 80_000,
    rechargedOn: today,
  });
});

describe.each([
  ["Rafa, of the same Casa", () => rafa.person.id],
  ["a person from outside", () => outsider.id],
])("%s", (_label, who) => {
  it("reads none of Ana's benefits or recharges", async () => {
    const rows = await asPerson(appServer, who(), async (tx) => {
      const benefits = await tx`select id from app.benefit where id = ${benefitId}`;
      const recharges =
        await tx`select id from app.benefit_recharge where benefit_id = ${benefitId}`;
      return { benefits: benefits.length, recharges: recharges.length };
    });
    expect(rows).toEqual({ benefits: 0, recharges: 0 });
  });

  it("renames nothing and deletes no recharge of Ana: the statements find no row", async () => {
    const counts = await asPerson(appServer, who(), async (tx) => {
      const renamed = await tx`update app.benefit set name = 'Meu' where id = ${benefitId}`;
      const deleted = await tx`delete from app.benefit_recharge where id = ${rechargeId}`;
      return { renamed: renamed.count, deleted: deleted.count };
    });
    expect(counts).toEqual({ renamed: 0, deleted: 0 });
    expect(await benefitRow()).toEqual({ name: "VR Empresa", archived: false, recharges: 1 });
  });

  it("a recharge on Ana's benefit fails (23514) and nothing is written", async () => {
    await expectDbError(
      rechargeAs(appServer, who(), benefitId, { amountCents: 1, rechargedOn: today }),
      "23514",
    );
    expect((await benefitRow()).recharges).toBe(1);
  });

  it("archives and restores nothing of Ana: NOT_FOUND (P0002)", async () => {
    await expectDbError(archiveAs(appServer, who(), benefitId), "P0002");
    await expectDbError(archiveAs(appServer, who(), benefitId, true), "P0002");
    expect((await benefitRow()).archived).toBe(false);
  });

  it("the restricted reads answer nothing of Ana", async () => {
    expect(await balancesAs(appServer, who())).toEqual([]);
    expect(await usageAs(appServer, who(), benefitId, today.slice(0, 7))).toEqual([]);
  });

  it("cannot insert a benefit in Ana's name: person_id is not insertable (42501)", async () => {
    await expectDbError(
      asPerson(
        appServer,
        who(),
        (tx) =>
          tx`insert into app.benefit (person_id, kind, name) values (${ana.person.id}, 'va', 'X')`,
      ),
      "42501",
    );
  });
});

describe("Ana herself", () => {
  it("reads her benefit with the balance of the recharge", async () => {
    expect(await balancesAs(appServer, ana.person.id)).toEqual([
      { benefit_id: benefitId, recharged: 80_000, spent: 0, balance: 80_000 },
    ]);
  });

  it("cannot update a recharge: there is no UPDATE privilege (42501)", async () => {
    await expectDbError(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`update app.benefit_recharge set amount_cents = 1 where id = ${rechargeId}`,
      ),
      "42501",
    );
  });

  it("cannot delete a benefit: only archive (42501)", async () => {
    await expectDbError(
      asPerson(
        appServer,
        ana.person.id,
        (tx) => tx`delete from app.benefit where id = ${benefitId}`,
      ),
      "42501",
    );
  });
});
