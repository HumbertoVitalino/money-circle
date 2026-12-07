import { beforeEach, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  asPerson,
  expectDbError,
  SQLSTATE,
  type TxSql,
} from "../support/db";
import {
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  endAndFreeze,
  frozenMonthsOf,
  giveConsent,
  leftoversOf,
  addSource,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeMember, arrangeShared } from "../support/organizers";

// Intent 261206, U1: app.freeze_split_on_exit with the profile income (contract 11 and 16; BR2.7,
// BR5.6, NFR2.3, NFR2.4, NFR1.8, R-06 of the contracts). The valid case for each of the four
// reasons; the refusals (a) to (d) with 42501 and an invalid reason with 22023; the repetition in
// the same transaction and in another one answering 0; a source started in 2000-01 in an
// organizer of 3 months freezing at most 3 months; two memberships ended in the same account
// deletion, each with its own mark; the mark of one membership never serving another; the mark
// gone in a new transaction.
const admin = adminSql();
const appServer = appServerSql();

let month: string;
let past: string;
let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;
let caio: SplitMember;

const freeze = (tx: TxSql, member: SplitMember, reason: string) =>
  tx<{ frozen: number }[]>`
    select app.freeze_split_on_exit(${member.membershipId}::uuid, ${reason}) as frozen`.then(
    (rows) => rows[0]!.frozen,
  );
const end = (tx: TxSql, member: SplitMember, reason: string) =>
  tx`select app.end_membership(${member.membershipId}::uuid, ${reason})`;
const markOf = (member: SplitMember) =>
  `app.membership_end.m${member.membershipId.replaceAll("-", "")}`;
const refused = (promise: Promise<unknown>) =>
  expectDbError(promise, SQLSTATE.insufficientPrivilege);

beforeEach(async () => {
  month = await currentMonth(admin);
  past = shiftMonth(month, -1);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
  [ana, beto, caio] = casa.members as [SplitMember, SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, past);
  await arrangeIncomes(appServer, casa, past, [600_000, 300_000, 100_000]);
  await arrangeExpense(admin, casa, { month: past, amountCents: 10_000 });
});

describe("valid case, each reason (BR2.7)", () => {
  it("left: freezes the ready months with the profile income, never deleting it", async () => {
    expect(await endAndFreeze(appServer, caio, caio, "left")).toBe(1);
    const [frozen] = await frozenMonthsOf(admin, casa.organizerId);
    expect(frozen).toMatchObject({ month: past, total: 10_000, reason: "left" });
    expect(frozen!.shares.map((s) => [s.basisPoints, s.shareCents])).toEqual([
      [6000, 6_000],
      [3000, 3_000],
      [1000, 1_000],
    ]);
    expect(await leftoversOf(admin, caio.membershipId, caio.person.id)).toEqual({
      settings: 0,
      sources: 1,
    });
  });

  it("removed: the owner removes a member in her own transaction", async () => {
    expect(await endAndFreeze(appServer, ana, beto, "removed")).toBe(1);
    expect((await frozenMonthsOf(admin, casa.organizerId))[0]?.reason).toBe("removed");
  });

  it("account-deleted: the person ends her own membership", async () => {
    const frozen = await asPerson(appServer, caio.person.id, async (tx) => {
      await end(tx, caio, "account-deleted");
      return freeze(tx, caio, "account-deleted");
    });
    expect(frozen).toBe(1);
  });

  it("consent-withdrawn: the person's own active membership", async () => {
    const frozen = await asPerson(appServer, beto.person.id, async (tx) => {
      const [row] = await tx<{ frozen: number }[]>`
        select app.withdraw_income_consent(${casa.organizerId}::uuid) as frozen`;
      return row!.frozen;
    });
    expect(frozen).toBe(1);
    expect(await leftoversOf(admin, beto.membershipId, beto.person.id)).toEqual({
      settings: 0,
      sources: 1,
    });
  });
});

describe("refusals (BR2.7 case 3)", () => {
  it("(a) ended in another transaction and still with consent", async () => {
    await asPerson(appServer, caio.person.id, (tx) => end(tx, caio, "left"));
    await refused(asPerson(appServer, caio.person.id, (tx) => freeze(tx, caio, "left")));
  });

  it("(b) ended in this transaction without its mark", async () => {
    await refused(
      asPerson(appServer, caio.person.id, async (tx) => {
        await end(tx, caio, "left");
        await tx`select set_config(${markOf(caio)}, '', true)`;
        return freeze(tx, caio, "left");
      }),
    );
  });

  it("(c) an active membership with an exit reason", async () => {
    await refused(asPerson(appServer, ana.person.id, (tx) => freeze(tx, beto, "removed")));
  });

  it("(d) consent-withdrawn of another person's membership", async () => {
    await refused(
      asPerson(appServer, ana.person.id, (tx) => freeze(tx, beto, "consent-withdrawn")),
    );
  });

  it("an invalid reason is 22023", async () => {
    await expectDbError(
      asPerson(appServer, caio.person.id, (tx) => freeze(tx, caio, "gone")),
      "22023",
    );
  });
});

describe("repetition (BR2.7 case 2)", () => {
  it("answers 0 in the same transaction and in another one, without changing anything", async () => {
    const [first, again] = await asPerson(appServer, caio.person.id, async (tx) => {
      await end(tx, caio, "left");
      return [await freeze(tx, caio, "left"), await freeze(tx, caio, "left")];
    });
    expect([first, again]).toEqual([1, 0]);
    const later = await asPerson(appServer, ana.person.id, (tx) => freeze(tx, caio, "left"));
    expect(later).toBe(0);
    expect(await frozenMonthsOf(admin, casa.organizerId)).toHaveLength(1);
  });
});

describe("candidate months (NFR1.8)", () => {
  it("a source from 2000-01 in an organizer of 3 months freezes at most 3 months", async () => {
    const other = await arrangeSplitCasa(appServer, admin, ["Lia", "Rui"]);
    const rui = other.members[1]!;
    await backdateOrganizer(admin, other.organizerId, shiftMonth(month, -2));
    await arrangeIncomes(appServer, other, "2000-01", [200_000, 100_000]);
    for (const at of [shiftMonth(month, -10), shiftMonth(month, -2), past, month]) {
      await arrangeExpense(admin, other, { month: at, amountCents: 3_000, day: 1 });
    }
    expect(await endAndFreeze(appServer, rui, rui)).toBe(3);
    const months = (await frozenMonthsOf(admin, other.organizerId)).map((f) => f.month);
    expect(months).toEqual([shiftMonth(month, -2), past, month]);
  });

  it("a month with nothing split or with someone not ready is not frozen", async () => {
    await arrangeExpense(admin, casa, { month, amountCents: 500, splitMode: "individual", day: 1 });
    await admin`delete from app.income_source where person_id = ${beto.person.id}`;
    expect(await endAndFreeze(appServer, caio, caio)).toBe(0);
  });
});

describe("the mark (contract 16, BR5.6)", () => {
  it("two memberships ended in the same account deletion, each with its own mark", async () => {
    const second = await arrangeShared(appServer, ana.person, "Praia");
    const caioThere = await arrangeMember(admin, second.organizerId, caio.person);
    await backdateOrganizer(admin, second.organizerId, past);
    const there: SplitMember = { person: caio.person, membershipId: caioThere };
    const anaThere: SplitMember = { person: ana.person, membershipId: second.ownerMembershipId };
    await giveConsent(appServer, second, anaThere);
    await giveConsent(appServer, second, there);
    await admin`insert into app.category (organizer_id, name, kind, is_default, sort_order)
                values (${second.organizerId}, 'Viagem', 'expense', true, 0)`;
    const [category] = await admin<{ id: string }[]>`
      select id from app.category where organizer_id = ${second.organizerId}`;
    await arrangeExpense(
      admin,
      { ...casa, organizerId: second.organizerId, categoryId: category!.id, members: [anaThere] },
      { month: past, amountCents: 2_000 },
    );

    const frozen = await asPerson(appServer, caio.person.id, async (tx) => {
      await end(tx, caio, "account-deleted");
      await end(tx, there, "account-deleted");
      return [
        await freeze(tx, caio, "account-deleted"),
        await freeze(tx, there, "account-deleted"),
      ];
    });
    expect(frozen).toEqual([1, 1]);
  });

  it("the mark of one membership never serves another", async () => {
    await refused(
      asPerson(appServer, ana.person.id, async (tx) => {
        await end(tx, beto, "removed");
        await end(tx, caio, "removed");
        await tx`select set_config(${markOf(caio)}, '', true)`;
        return freeze(tx, caio, "removed");
      }),
    );
  });

  it("is written with the person and gone in a new transaction", async () => {
    const inside = await asPerson(appServer, caio.person.id, async (tx) => {
      await end(tx, caio, "left");
      const [row] = await tx<{ mark: string | null }[]>`
        select current_setting(${markOf(caio)}, true) as mark`;
      return row!.mark;
    });
    expect(inside).toBe(caio.person.id);
    const after = await asPerson(appServer, caio.person.id, async (tx) => {
      const [row] = await tx<{ mark: string | null }[]>`
        select current_setting(${markOf(caio)}, true) as mark`;
      return row!.mark;
    });
    expect(after ?? "").toBe("");
  });

  it("a source of the one leaving still counts in the freeze", async () => {
    await addSource(appServer, caio, { startMonth: past, amountCents: 100_000, name: "Bico" });
    expect(await endAndFreeze(appServer, caio, caio)).toBe(1);
    const [frozen] = await frozenMonthsOf(admin, casa.organizerId);
    // Ana 600, Beto 300, Caio 200 (two sources): 1.100,00.
    expect(frozen!.shares.find((s) => s.membershipId === caio.membershipId)?.basisPoints).toBe(
      1818,
    );
  });
});
