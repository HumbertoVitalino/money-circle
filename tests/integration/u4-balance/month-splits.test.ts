import { beforeAll, describe, expect, it } from "vitest";
import { adminSql, appServerSql, asAnonymousAuthenticated, expectDbError } from "../support/db";
import {
  arrangeOwned,
  arrangeSnapshot,
  backdateExit,
  backdateJoin,
  endMembershipAs,
  monthSplitsAs,
  type MonthSplitDbRow,
} from "../support/balance";
import {
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  giveConsent,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { arrangeMember } from "../support/organizers";

// Intent 261206, U4 (BR3.2, BR6.3; NFR2.25, NFR3.28): app.my_month_splits answers, for each month
// of each active shared organizer of the caller, the status in the order of BR3.2 (frozen, fewer
// than 2 active members, waiting, complete), only her own proportion and share, whether the month
// has split expenses and who is missing; never an income.
const admin = adminSql();
const appServer = appServerSql();

const M1 = "2025-01";
const M2 = "2025-02";
const M3 = "2025-03";
const M4 = "2025-04";

let casa: SplitCasa;
let rafa: SplitMember;
let ana: SplitMember;

function byMonth(rows: MonthSplitDbRow[], organizerId: string, month: string) {
  return rows.find((r) => r.organizer_id === organizerId && r.month === month);
}

beforeAll(async () => {
  casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana"]);
  [rafa, ana] = casa.members as [SplitMember, SplitMember];
  await backdateOrganizer(admin, casa.organizerId, "2024-12");
  // Incomes from M2: M1 waits for both (no-income), M2 and M3 are complete (60/40).
  await arrangeIncomes(appServer, casa, M2, [600_000, 400_000]);
  await arrangeOwned(admin, casa, {
    month: M1,
    amountCents: 10_000,
    author: rafa,
    ownership: "split",
  });
  await arrangeOwned(admin, casa, {
    month: M2,
    amountCents: 10_000,
    author: rafa,
    ownership: "split",
  });
  // M3 has no split expense; M4 is frozen with Ana's stored share.
  await arrangeOwned(admin, casa, {
    month: M4,
    amountCents: 7_000,
    author: rafa,
    ownership: "split",
  });
  await arrangeSnapshot(admin, casa, M4, 5_000, [
    { member: rafa, basisPoints: 5_000, shareCents: 2_500 },
    { member: ana, basisPoints: 5_000, shareCents: 2_500 },
  ]);
});

describe("the status in the order of BR3.2 (NFR3.28)", () => {
  it("waiting, with who is missing and whether it is the caller", async () => {
    const rows = await monthSplitsAs(appServer, ana.person.id, M1, M4);
    expect(byMonth(rows, casa.organizerId, M1)).toEqual({
      organizer_id: casa.organizerId,
      month: M1,
      status: "waiting",
      proportion_basis_points: null,
      share_cents: null,
      has_split_expenses: true,
      missing: [
        { label: "Rafa", reason: "no-income", isCaller: false },
        { label: "Ana", reason: "no-income", isCaller: true },
      ],
    });
  });

  it("complete, with the caller's own proportion and share only", async () => {
    const rows = await monthSplitsAs(appServer, ana.person.id, M1, M4);
    expect(byMonth(rows, casa.organizerId, M2)).toMatchObject({
      status: "complete",
      proportion_basis_points: 4_000,
      share_cents: 4_000,
      has_split_expenses: true,
      missing: [],
    });
    const forRafa = await monthSplitsAs(appServer, rafa.person.id, M2, M2);
    expect(byMonth(forRafa, casa.organizerId, M2)).toMatchObject({
      proportion_basis_points: 6_000,
      share_cents: 6_000,
    });
  });

  it("complete without split expenses: share zero, no split expenses", async () => {
    const rows = await monthSplitsAs(appServer, ana.person.id, M3, M3);
    expect(byMonth(rows, casa.organizerId, M3)).toMatchObject({
      status: "complete",
      share_cents: 0,
      has_split_expenses: false,
    });
  });

  it("frozen comes first, with the stored share", async () => {
    const rows = await monthSplitsAs(appServer, ana.person.id, M4, M4);
    expect(byMonth(rows, casa.organizerId, M4)).toMatchObject({
      status: "frozen",
      proportion_basis_points: 5_000,
      share_cents: 2_500,
      has_split_expenses: true,
    });
  });

  it("an organizer with one active member is no-split, even without income or consent", async () => {
    const solo = await arrangeSplitCasa(appServer, admin, ["Solo"]);
    await backdateOrganizer(admin, solo.organizerId, "2024-12");
    const owner = solo.members[0]!;
    await arrangeOwned(admin, solo, {
      month: M1,
      amountCents: 3_000,
      author: owner,
      ownership: "split",
    });
    const rows = await monthSplitsAs(appServer, owner.person.id, M1, M2);
    expect(byMonth(rows, solo.organizerId, M1)).toMatchObject({
      status: "no-split",
      share_cents: null,
      has_split_expenses: true,
    });
    expect(byMonth(rows, solo.organizerId, M2)).toMatchObject({
      status: "no-split",
      has_split_expenses: false,
    });
  });

  it("the months before the organizer existed are not answered", async () => {
    const rows = await monthSplitsAs(appServer, ana.person.id, "2024-06", "2024-11");
    expect(rows.some((r) => r.organizer_id === casa.organizerId)).toBe(false);
  });
});

describe("leaving and coming back in the same month (NFR2.24)", () => {
  it("a frozen month finds the share of her earlier membership", async () => {
    const casa2 = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana"]);
    const [owner, member] = casa2.members as [SplitMember, SplitMember];
    await backdateOrganizer(admin, casa2.organizerId, "2024-12");
    await backdateJoin(admin, member.membershipId, "2024-12");
    await arrangeSnapshot(admin, casa2, M3, 9_000, [
      { member: owner, basisPoints: 6_667, shareCents: 6_000 },
      { member, basisPoints: 3_333, shareCents: 3_000 },
    ]);
    await endMembershipAs(appServer, owner, member, "removed");
    await backdateExit(admin, member.membershipId, M3);
    const back = await arrangeMember(
      admin,
      casa2.organizerId,
      member.person,
      new Date(`${M3}-25T12:00:00Z`),
    );
    await giveConsent(appServer, casa2, { person: member.person, membershipId: back });
    const rows = await monthSplitsAs(appServer, member.person.id, M3, M3);
    expect(byMonth(rows, casa2.organizerId, M3)).toMatchObject({
      status: "frozen",
      proportion_basis_points: 3_333,
      share_cents: 3_000,
    });
  });
});

describe("what it never answers (NFR2.25)", () => {
  it("no income column and no income inside missing", async () => {
    const rows = await monthSplitsAs(appServer, ana.person.id, M1, M4);
    for (const row of rows) {
      expect(Object.keys(row).sort()).toEqual([
        "has_split_expenses",
        "missing",
        "month",
        "organizer_id",
        "proportion_basis_points",
        "share_cents",
        "status",
      ]);
      for (const item of row.missing)
        expect(Object.keys(item).sort()).toEqual(["isCaller", "label", "reason"]);
    }
  });

  it("guards: 22023 for an invalid range, 42501 without a session", async () => {
    await expectDbError(monthSplitsAs(appServer, ana.person.id, M2, M1), "22023");
    await expectDbError(
      asAnonymousAuthenticated(
        appServer,
        (tx) => tx`select * from app.my_month_splits(${M1}, ${M1})`,
      ),
      "42501",
    );
  });
});
