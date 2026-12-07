import { beforeEach, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asPerson, expectDbError, SQLSTATE } from "../support/db";
import {
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  endAndFreeze,
  giveConsent,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeMember, arrangeShared } from "../support/organizers";

// Intent 261206, U2 (BR3.5, NFR2.9, NFR1.17): app.my_month_split_targets answers, for the caller
// and a month, the shared organizers whose split her income changes (an active membership with
// her consent, created in the month or before) and whether that month is frozen there. Never an
// income, a proportion, a share, another member, nor organizers she left or did not consent to.
const admin = adminSql();
const appServer = appServerSql();

interface Target {
  organizer_id: string;
  organizer_name: string;
  frozen: boolean;
}

let month: string;
let past: string;
let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;

const targetsOf = (member: SplitMember, at: string) =>
  asPerson(
    appServer,
    member.person.id,
    (tx) => tx<Target[]>`select * from app.my_month_split_targets(${`${at}-01`}::date)`,
  );

beforeEach(async () => {
  month = await currentMonth(admin);
  past = shiftMonth(month, -1);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
  [ana, beto] = casa.members as [SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, past);
});

describe("what it answers (BR3.5)", () => {
  it("the shared organizer with her consent, open in the month", async () => {
    await giveConsent(appServer, casa, ana);
    expect(await targetsOf(ana, month)).toEqual([
      { organizer_id: casa.organizerId, organizer_name: "Casa", frozen: false },
    ]);
  });

  it("frozen is true for a frozen month and false for the open one", async () => {
    await arrangeIncomes(appServer, casa, past, [600_000, 300_000, 100_000]);
    await arrangeExpense(admin, casa, { month: past, amountCents: 10_000 });
    const caio = casa.members[2]!;
    expect(await endAndFreeze(appServer, caio, caio)).toBe(1);
    expect((await targetsOf(ana, past))[0]?.frozen).toBe(true);
    expect((await targetsOf(ana, month))[0]?.frozen).toBe(false);
  });

  it("a day other than the first is read as its month", async () => {
    await giveConsent(appServer, casa, ana);
    const rows = await asPerson(
      appServer,
      ana.person.id,
      (tx) => tx<Target[]>`select * from app.my_month_split_targets(${`${month}-17`}::date)`,
    );
    expect(rows).toHaveLength(1);
  });

  it("answers no income, proportion, share nor other member", async () => {
    await arrangeIncomes(appServer, casa, month, [123_456, 654_321, 111_111]);
    const rows = await targetsOf(ana, month);
    const text = JSON.stringify(rows);
    expect(Object.keys(rows[0]!).sort()).toEqual(["frozen", "organizer_id", "organizer_name"]);
    for (const forbidden of ["123456", "654321", "111111", beto.membershipId, beto.person.id]) {
      expect(text).not.toContain(forbidden);
    }
  });
});

describe("what it leaves out (BR3.5)", () => {
  it("an organizer without her consent", async () => {
    await giveConsent(appServer, casa, beto);
    expect(await targetsOf(ana, month)).toEqual([]);
  });

  it("an organizer she left", async () => {
    await giveConsent(appServer, casa, beto);
    await asPerson(appServer, beto.person.id, async (tx) => {
      await tx`select app.end_membership(${beto.membershipId}::uuid, 'left')`;
      await tx`select app.freeze_split_on_exit(${beto.membershipId}::uuid, 'left')`;
    });
    expect(await targetsOf(beto, month)).toEqual([]);
  });

  it("an organizer created after the month", async () => {
    await giveConsent(appServer, casa, ana);
    expect(await targetsOf(ana, shiftMonth(month, -2))).toEqual([]);
  });

  it("the personal organizer, and another shared one only where she consented", async () => {
    const praia = await arrangeShared(appServer, beto.person, "Praia");
    await arrangeMember(admin, praia.organizerId, ana.person);
    await giveConsent(appServer, casa, ana);
    const rows = await targetsOf(ana, month);
    expect(rows.map((r) => r.organizer_name)).toEqual(["Casa"]);
    expect(rows.map((r) => r.organizer_id)).not.toContain(ana.person.space.organizerId);
  });
});

describe("refusals (NFR2.9)", () => {
  it("without a session it is refused with 42501", async () => {
    await expectDbError(
      admin.begin(async (tx) => {
        await tx`set local role authenticated`;
        await tx`select * from app.my_month_split_targets(current_date)`;
      }),
      SQLSTATE.insufficientPrivilege,
    );
  });
});
