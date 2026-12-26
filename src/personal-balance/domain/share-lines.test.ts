import { describe, expect, it } from "vitest";
import type { MySplitShareV1 } from "@/income-split/contracts/income-split-port.v1";
import type { ShareInputV2 } from "@/ledger/contracts/ledger-port.v2";
import { myExpensesOf, organizerShares } from "./share-lines";

// Intent 261206, U4 (BR3.1 to BR3.5, BR3.7, BR3.8): the caller's part of each organizer in a
// month, with each situation of BR3.2 and the organizer she left of BR3.3.
const M = "2026-03";

function input(
  organizerId: string,
  rule: ShareInputV2["rule"],
  amountCents: number,
  extra: Partial<ShareInputV2> = {},
): ShareInputV2 {
  return {
    organizerId,
    organizerKind: "shared",
    month: M,
    categoryId: "c1",
    amountCents,
    rule,
    leftOrganizer: false,
    ...extra,
  };
}

function only(inputs: ShareInputV2[], share?: MySplitShareV1) {
  const result = organizerShares(M, inputs, share ? [share] : []);
  if (!result.ok) throw new Error("overflow");
  return result.value;
}

describe("BR3.1 and BR3.2", () => {
  it("personal counts whole, without quota", () => {
    const [p] = only([input("p", "full", 5_000, { organizerKind: "personal" })]);
    expect(p).toMatchObject({ quotaSource: "personal", myShareCents: 5_000, partial: [] });
  });

  it("complete: whole plus the quota, distributed by category", () => {
    const [o] = only(
      [
        input("o", "full", 1_000),
        input("o", "split", 6_000, { categoryId: "c1" }),
        input("o", "split", 4_000, { categoryId: "c2" }),
        input("o", "zero", 9_999),
      ],
      {
        organizerId: "o",
        month: M,
        left: false,
        status: "complete",
        proportionBasisPoints: 4_000,
        shareCents: 4_000,
        hasSplitExpenses: true,
      },
    );
    expect(o).toMatchObject({ wholeCents: 1_000, quotaCents: 4_000, myShareCents: 5_000 });
    expect(o!.byCategory).toEqual([
      { categoryId: "c1", myShareCents: 1_000 + 2_400 },
      { categoryId: "c2", myShareCents: 1_600 },
    ]);
  });

  it("no-split (fewer than 2 active members): 100% of the split total, no partial", () => {
    const [o] = only([input("o", "split", 3_000)], {
      organizerId: "o",
      month: M,
      left: false,
      status: "no-split",
      hasSplitExpenses: true,
    });
    expect(o).toMatchObject({ quotaCents: 3_000, myShareCents: 3_000, partial: [] });
  });

  it("waiting: the quota stays out and the month is partial", () => {
    const [o] = only([input("o", "full", 500), input("o", "split", 3_000)], {
      organizerId: "o",
      month: M,
      left: false,
      status: "waiting",
      hasSplitExpenses: true,
      missingMembers: [{ label: "Ana", reason: "no-income", isCaller: false }],
    });
    expect(o).toMatchObject({ quotaCents: 0, myShareCents: 500 });
    expect(o!.partial).toEqual([{ organizerId: "o", month: M, reason: "split-waiting" }]);
  });

  it("waiting without split expenses is not partial", () => {
    const [o] = only([input("o", "full", 500)], {
      organizerId: "o",
      month: M,
      left: false,
      status: "waiting",
      hasSplitExpenses: false,
      missingMembers: [{ label: "Ana", reason: "no-income", isCaller: false }],
    });
    expect(o!.partial).toEqual([]);
  });

  it("frozen: the stored quota; without split expenses left it is the orphan row (BR3.7)", () => {
    const [o] = only([input("o", "full", 100)], {
      organizerId: "o",
      month: M,
      left: false,
      status: "frozen",
      proportionBasisPoints: 5_000,
      shareCents: 700,
      hasSplitExpenses: true,
    });
    expect(o).toMatchObject({ quotaCents: 700, myShareCents: 800 });
    expect(o!.byCategory).toEqual([
      { categoryId: "c1", myShareCents: 100 },
      { categoryId: null, myShareCents: 700 },
    ]);
  });
});

describe("BR3.3: an organizer she left", () => {
  const leftInput = (rule: ShareInputV2["rule"], cents: number) =>
    input("x", rule, cents, { categoryId: null, leftOrganizer: true });

  it("frozen: her whole expenses and the stored quota, in one row without category", () => {
    const [o] = only([leftInput("full", 200), leftInput("split", 1_000)], {
      organizerId: "x",
      month: M,
      left: true,
      status: "frozen",
      proportionBasisPoints: 3_000,
      shareCents: 300,
      hasSplitExpenses: true,
    });
    expect(o).toMatchObject({ left: true, myShareCents: 500, partial: [] });
    expect(o!.byCategory).toEqual([{ categoryId: null, myShareCents: 500 }]);
  });

  it("not frozen with split expenses: quota zero and left-unsettled", () => {
    const [o] = only([leftInput("full", 200), leftInput("split", 1_000)], {
      organizerId: "x",
      month: M,
      left: true,
      status: "left-unsettled",
    });
    expect(o).toMatchObject({ myShareCents: 200 });
    expect(o!.partial).toEqual([{ organizerId: "x", month: M, reason: "left-unsettled" }]);
  });

  it("not frozen without split expenses is not partial", () => {
    const [o] = only([leftInput("full", 200)], {
      organizerId: "x",
      month: M,
      left: true,
      status: "left-unsettled",
    });
    expect(o!.partial).toEqual([]);
  });
});

describe("edges", () => {
  it("a split expense with no answer of the Divisão is flagged, never silently complete", () => {
    const [o] = only([input("o", "split", 1_000)]);
    expect(o).toMatchObject({ quotaSource: "unknown", quotaCents: 0 });
    expect(o!.partial).toEqual([{ organizerId: "o", month: M, reason: "split-waiting" }]);
  });

  it("reads only the asked month and sums every organizer (BR3.8)", () => {
    const result = organizerShares(
      M,
      [
        input("a", "full", 100),
        input("b", "full", 250),
        input("a", "full", 9, { month: "2026-04" }),
      ],
      [],
    );
    expect(result.ok && myExpensesOf(result.value)).toEqual({ ok: true, value: 350 });
  });

  it("a sum outside the safe integer range is OVERFLOW", () => {
    const big = Number.MAX_SAFE_INTEGER;
    expect(
      organizerShares(
        M,
        [input("a", "full", big), input("a", "full", 1, { categoryId: "c1" })],
        [],
      ),
    ).toEqual({
      ok: false,
      error: "OVERFLOW",
    });
  });
});
