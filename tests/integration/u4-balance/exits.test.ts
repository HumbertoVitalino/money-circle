import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson } from "../support/db";
import { endMembershipAs } from "../support/balance";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "../support/income-split";
import { currentMonth } from "../support/ledger";

// Intent 261206, U4 (NFR-design Q1; BR3.3, NFR2.24): app.end_membership writes whose the ended
// membership was in app.membership_exit for `left` and `removed`, never for `account-deleted`;
// only that person reads the row, and deleting the organizer deletes its rows.
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let rafa: SplitMember;
let ana: SplitMember;
let bia: SplitMember;
let caio: SplitMember;
let month: string;

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana", "Bia", "Caio"]);
  [rafa, ana, bia, caio] = casa.members as [SplitMember, SplitMember, SplitMember, SplitMember];
  month = await currentMonth(admin);
});

async function exitsReadBy(personId: string) {
  return asPerson(
    appServer,
    personId,
    (tx) => tx<{ membership_id: string; person_id: string; organizer_id: string; ended: string }[]>`
      select membership_id, person_id, organizer_id, to_char(ended_month, 'YYYY-MM') as ended
      from app.membership_exit order by membership_id`,
  );
}

describe("the exit row (Q1)", () => {
  it("the owner removes Ana: the row is Ana's, with the exit month", async () => {
    await endMembershipAs(appServer, rafa, ana, "removed");
    expect(await exitsReadBy(ana.person.id)).toEqual([
      {
        membership_id: ana.membershipId,
        person_id: ana.person.id,
        organizer_id: casa.organizerId,
        ended: month,
      },
    ]);
  });

  it("Rafa, who removed her, does not read Ana's row", async () => {
    expect(await exitsReadBy(rafa.person.id)).toEqual([]);
  });

  it("Bia leaves: her own row", async () => {
    await endMembershipAs(appServer, bia, bia, "left");
    const rows = await exitsReadBy(bia.person.id);
    expect(rows.map((r) => r.membership_id)).toEqual([bia.membershipId]);
  });

  it("the membership itself still loses the person (contract 16 unchanged)", async () => {
    const [row] = await admin<{ person_id: string | null; status: string }[]>`
      select person_id, status from app.membership where id = ${bia.membershipId}`;
    expect(row).toEqual({ person_id: null, status: "ended" });
  });

  it("an exit by account-deleted writes no row", async () => {
    await endMembershipAs(appServer, caio, caio, "account-deleted");
    const [row] = await admin<{ count: number }[]>`
      select count(*)::int as count from app.membership_exit
      where membership_id = ${caio.membershipId}`;
    expect(row!.count).toBe(0);
  });

  it("ending an ended membership again writes nothing more", async () => {
    await endMembershipAs(appServer, rafa, ana, "removed");
    const [row] = await admin<{ count: number }[]>`
      select count(*)::int as count from app.membership_exit where person_id = ${ana.person.id}`;
    expect(row!.count).toBe(1);
  });

  it("deleting the organizer deletes its exit rows with the memberships", async () => {
    await admin`delete from app.category where organizer_id = ${casa.organizerId}`;
    await asPerson(
      appServer,
      rafa.person.id,
      (tx) => tx`select app.delete_organizer(${casa.organizerId}::uuid)`,
    );
    const [row] = await admin<{ count: number }[]>`
      select count(*)::int as count from app.membership_exit
      where organizer_id = ${casa.organizerId}`;
    expect(row!.count).toBe(0);
  });
});
