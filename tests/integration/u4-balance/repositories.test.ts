import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createUserProfileRepository } from "@/account/infrastructure/user-profile-repository";
import {
  createSplitRepository,
  parseMyLeftMonthSplitRow,
  parseMyMonthSplitRow,
  UnexpectedMySplitAnswerError,
} from "@/income-split/infrastructure/split-repository";
import { createTransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import { createStartingWealthRepository } from "@/personal-balance/infrastructure/starting-wealth-repository";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql, type TestPerson } from "../support/db";
import { arrangeOwned, backdateExit, endMembershipAs } from "../support/balance";
import {
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// Intent 261206, U4: the repositories of U4 against the local Supabase, through
// withPersonTransaction exactly as the use cases run them: each read and write with each
// person's session, what someone who is not a member gets, and the closed parsers refusing an
// answer outside the format (contract 11; NFR2.21 to NFR2.25, NFR3.24).
const admin = adminSql();
const appServer = appServerSql();

let casa: SplitCasa;
let rafa: SplitMember;
let ana: SplitMember;
let beto: SplitMember;
let outsider: SplitMember;
let month: string;
let past: string;

const as = <T>(person: TestPerson, work: (tx: PersonTx) => Promise<T>) =>
  withPersonTransaction(person, work);

/** The SQLSTATE of a failure, also when drizzle wraps the driver's error. */
async function sqlStateOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    const e = error as { code?: string; cause?: { code?: string } };
    return e.code ?? e.cause?.code;
  }
  return undefined;
}

beforeAll(async () => {
  month = await currentMonth(admin);
  past = shiftMonth(month, -1);
  casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana", "Beto"]);
  [rafa, ana, beto] = casa.members as [SplitMember, SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, past);
  await arrangeIncomes(appServer, casa, past, [600_000, 300_000, 100_000]);
  const lonely = await arrangeSplitCasa(appServer, admin, ["Caio"]);
  outsider = lonely.members[0]!;
  // In the past month: a split expense and one pending for Ana. This month: one only Ana's own.
  await arrangeOwned(admin, casa, {
    month: past,
    amountCents: 10_000,
    author: rafa,
    ownership: "split",
  });
  await arrangeOwned(admin, casa, {
    month: past,
    amountCents: 4_000,
    author: rafa,
    ownership: "member",
    owner: ana,
    status: "pending",
  });
  await arrangeOwned(admin, casa, { month, amountCents: 2_500, author: ana, ownership: "author" });
  // Beto was removed in the past month: the organizer is one he left.
  await endMembershipAs(appServer, rafa, beto, "removed");
  await backdateExit(admin, beto.membershipId, past);
});

afterAll(async () => {
  await closeDatabase();
});

describe("StartingWealthRepository", () => {
  it("reads nothing, writes the first time, then only changes the value", async () => {
    expect(await as(ana.person, (tx) => createStartingWealthRepository(tx).find())).toBeNull();
    const first = await as(ana.person, (tx) => createStartingWealthRepository(tx).save(150_000));
    expect(first).toEqual({ amountCents: 150_000, startMonth: month, created: true });
    const second = await as(ana.person, (tx) => createStartingWealthRepository(tx).save(0));
    expect(second).toEqual({ amountCents: 0, startMonth: month, created: false });
    expect(await as(ana.person, (tx) => createStartingWealthRepository(tx).find())).toEqual({
      amountCents: 0,
      startMonth: month,
    });
  });

  it("another person never reads it (NFR2.21)", async () => {
    expect(await as(rafa.person, (tx) => createStartingWealthRepository(tx).find())).toBeNull();
  });

  it("the largest value comes back exact, and a value out of range is refused", async () => {
    const saved = await as(rafa.person, (tx) =>
      createStartingWealthRepository(tx).save(9_999_999_999),
    );
    expect(saved.amountCents).toBe(9_999_999_999);
    expect(
      await sqlStateOf(as(rafa.person, (tx) => createStartingWealthRepository(tx).save(-1))),
    ).toBe("22023");
  });

  it("the deletion is refused outside an account deletion", async () => {
    expect(
      await sqlStateOf(
        as(ana.person, (tx) => createStartingWealthRepository(tx).deleteOnAccountDeletion()),
      ),
    ).toBe("42501");
  });
});

describe("UserProfileRepository (BR2.1)", () => {
  it("writes the welcome mark once and reads it with the profile", async () => {
    const before = await as(rafa.person, (tx) =>
      createUserProfileRepository(tx).findByPersonId(rafa.person.id),
    );
    expect(before?.welcomeDeferredAt).toBeNull();
    const first = await as(rafa.person, (tx) => createUserProfileRepository(tx).deferMyWelcome());
    const again = await as(rafa.person, (tx) => createUserProfileRepository(tx).deferMyWelcome());
    expect(again.getTime()).toBe(first.getTime());
    const after = await as(rafa.person, (tx) =>
      createUserProfileRepository(tx).findByPersonId(rafa.person.id),
    );
    expect(after?.welcomeDeferredAt?.getTime()).toBe(first.getTime());
  });
});

describe("TransactionRepository (U4)", () => {
  it("shareInputs reads app.my_share_inputs, with the category of an active organizer", async () => {
    const rows = await as(ana.person, (tx) =>
      createTransactionRepository(tx).shareInputs(past, month),
    );
    const mine = rows.filter((r) => r.organizerId === casa.organizerId);
    expect(mine).toEqual(
      expect.arrayContaining([
        {
          organizerId: casa.organizerId,
          organizerKind: "shared",
          month: past,
          categoryId: casa.categoryId,
          amountCents: 10_000,
          rule: "split",
          leftOrganizer: false,
        },
        {
          organizerId: casa.organizerId,
          organizerKind: "shared",
          month: past,
          categoryId: casa.categoryId,
          amountCents: 4_000,
          rule: "zero",
          leftOrganizer: false,
        },
        {
          organizerId: casa.organizerId,
          organizerKind: "shared",
          month,
          categoryId: casa.categoryId,
          amountCents: 2_500,
          rule: "full",
          leftOrganizer: false,
        },
      ]),
    );
  });

  it("the organizer someone left comes without category, only up to the exit month", async () => {
    const rows = await as(beto.person, (tx) =>
      createTransactionRepository(tx).shareInputs(past, month),
    );
    const left = rows.filter((r) => r.organizerId === casa.organizerId);
    expect(left.length).toBeGreaterThan(0);
    for (const row of left) {
      expect(row.leftOrganizer).toBe(true);
      expect(row.categoryId).toBeNull();
      expect(row.month).toBe(past);
    }
  });

  it("listMyMonthExpenses reads the month of the active organizers only", async () => {
    const { fromDate, toDate } = { fromDate: `${past}-01`, toDate: `${month}-01` };
    const anas = await as(ana.person, (tx) =>
      createTransactionRepository(tx).listMyMonthExpenses(fromDate, toDate),
    );
    expect(anas.map((t) => t.amountCents).sort()).toEqual([10_000, 4_000].sort());
    expect(anas.every((t) => t.organizerId === casa.organizerId)).toBe(true);
    const betos = await as(beto.person, (tx) =>
      createTransactionRepository(tx).listMyMonthExpenses(fromDate, toDate),
    );
    expect(betos.filter((t) => t.organizerId === casa.organizerId)).toEqual([]);
    const outsiders = await as(outsider.person, (tx) =>
      createTransactionRepository(tx).listMyMonthExpenses(fromDate, toDate),
    );
    expect(outsiders.filter((t) => t.organizerId === casa.organizerId)).toEqual([]);
  });

  it("sumByOrganizer answers what stayed out of the total (BR7.4)", async () => {
    const [sum] = await as(ana.person, (tx) =>
      createTransactionRepository(tx).sumByOrganizer(
        [casa.organizerId],
        `${past}-01`,
        `${month}-01`,
      ),
    );
    expect(sum).toMatchObject({
      organizerId: casa.organizerId,
      expenseCents: 10_000,
      outsideTotalCents: 4_000,
    });
  });
});

describe("SplitRepository (U4)", () => {
  it("myMonthSplits answers only the caller's own share", async () => {
    const rows = await as(ana.person, (tx) => createSplitRepository(tx).myMonthSplits(past, past));
    expect(rows).toEqual([
      {
        organizerId: casa.organizerId,
        month: past,
        status: "frozen",
        proportionBasisPoints: expect.any(Number),
        shareCents: expect.any(Number),
        hasSplitExpenses: true,
      },
    ]);
  });

  it("myLeftMonthSplits answers the months up to the exit, never after", async () => {
    const rows = await as(beto.person, (tx) =>
      createSplitRepository(tx).myLeftMonthSplits(past, month),
    );
    expect(rows.map((r) => [r.organizerId, r.month])).toEqual([[casa.organizerId, past]]);
  });

  it("someone who is not a member gets nothing of the organizer", async () => {
    const rows = await as(outsider.person, (tx) =>
      createSplitRepository(tx).myMonthSplits(past, month),
    );
    expect(rows.filter((r) => r.organizerId === casa.organizerId)).toEqual([]);
    const left = await as(outsider.person, (tx) =>
      createSplitRepository(tx).myLeftMonthSplits(past, month),
    );
    expect(left).toEqual([]);
  });

  it("a malformed month is refused by the database", async () => {
    expect(
      await sqlStateOf(
        as(ana.person, (tx) => createSplitRepository(tx).myMonthSplits("2025-13", month)),
      ),
    ).toBe("22023");
  });

  it("the parsers refuse an answer outside the format", () => {
    const base = {
      organizer_id: casa.organizerId,
      month: past,
      status: "complete",
      proportion_basis_points: 6_000,
      share_cents: "6000",
      has_split_expenses: true,
      missing: [],
    };
    expect(parseMyMonthSplitRow(base)).toMatchObject({ shareCents: 6_000 });
    for (const bad of [
      { ...base, income_cents: "600000" },
      { ...base, share_cents: "9007199254740993" },
      { ...base, proportion_basis_points: 10_001 },
      { ...base, status: "missing" },
      { ...base, status: "waiting", proportion_basis_points: null, share_cents: null },
      {
        ...base,
        status: "waiting",
        proportion_basis_points: null,
        share_cents: null,
        missing: [{ label: "Rafa", reason: "no-income", isCaller: false, incomeCents: 1 }],
      },
    ]) {
      expect(() => parseMyMonthSplitRow(bad)).toThrow(UnexpectedMySplitAnswerError);
    }
    expect(() =>
      parseMyLeftMonthSplitRow({
        organizer_id: casa.organizerId,
        month: past,
        status: "not-frozen",
        proportion_basis_points: 5_000,
        share_cents: null,
      }),
    ).toThrow(UnexpectedMySplitAnswerError);
  });
});

describe("OrganizerRepository (contract 15)", () => {
  it("the deletion of the exits is refused without the account deletion mark", async () => {
    expect(
      await sqlStateOf(
        as(beto.person, (tx) => createOrganizerRepository(tx).deleteMyExitsOnAccountDeletion()),
      ),
    ).toBe("42501");
  });

  it("with the mark, deletes only the caller's exits", async () => {
    await as(beto.person, async (tx) => {
      const organizers = createOrganizerRepository(tx);
      await organizers.markAccountDeletion();
      await organizers.deleteMyExitsOnAccountDeletion();
    });
    const [row] = await admin<{ count: number }[]>`
      select count(*)::int as count from app.membership_exit where person_id = ${beto.person.id}`;
    expect(row!.count).toBe(0);
  });
});
