import { describe, expect, it } from "vitest";
import {
  distributeByCategory,
  distributeByExpense,
  distributeShare,
  type SplitExpense,
} from "./distribute-share";

// Intent 261206, U4 (BR3.6, BR3.7; NFR3.25): the two levels by the largest remainder close to the
// cent per organizer, per category and per expense, with the tie-breaks of BR3.6; a property test
// with its own fixed-seed generator runs 1.000 cases.

function expense(id: string, categoryId: string, amountCents: number, day = 10): SplitExpense {
  return {
    transactionId: id,
    categoryId,
    occurredOn: `2026-03-${String(day).padStart(2, "0")}`,
    amountCents,
  };
}

describe("the example of BR3.6", () => {
  it("quota 100 over Mercado 200 and Saúde 100: Mercado 67, its two expenses add to 67", () => {
    const expenses = [expense("t1", "mercado", 100, 1), expense("t2", "mercado", 100, 2)];
    expenses.push(expense("t3", "saude", 100));
    const result = distributeShare(
      100,
      [
        { categoryId: "mercado", splitCents: 200 },
        { categoryId: "saude", splitCents: 100 },
      ],
      expenses,
    );
    expect(result.byCategory).toEqual([
      { categoryId: "mercado", myShareCents: 67 },
      { categoryId: "saude", myShareCents: 33 },
    ]);
    // Level 2: 33 + 33 and the leftover cent to the oldest expense.
    expect(result.byExpense.get("t1")).toBe(34);
    expect(result.byExpense.get("t2")).toBe(33);
    expect(result.byExpense.get("t3")).toBe(33);
    expect(result.frozenOrphanCents).toBe(0);
  });
});

describe("tie-breaks (BR3.6)", () => {
  it("a tie of remainders between categories goes to the smallest category id", () => {
    expect(
      distributeByCategory(1, [
        { categoryId: "b", splitCents: 50 },
        { categoryId: "a", splitCents: 50 },
      ]),
    ).toEqual([
      { categoryId: "b", myShareCents: 0 },
      { categoryId: "a", myShareCents: 1 },
    ]);
  });

  it("a tie between expenses goes to the oldest, then to the smallest id", () => {
    const parts = distributeByExpense(2, [
      expense("z", "c", 10, 5),
      expense("y", "c", 10, 3),
      expense("x", "c", 10, 5),
    ]);
    expect(parts.get("y")).toBe(1);
    expect(parts.get("x")).toBe(1);
    expect(parts.get("z")).toBe(0);
  });
});

describe("BR3.7: a frozen quota without split expenses", () => {
  it("goes whole to the orphan row", () => {
    expect(distributeShare(500, [], [])).toEqual({
      byCategory: [],
      byExpense: new Map(),
      frozenOrphanCents: 500,
    });
    expect(distributeShare(500, [{ categoryId: "c", splitCents: 0 }]).frozenOrphanCents).toBe(500);
  });

  it("a zero quota spreads zeros", () => {
    const result = distributeShare(
      0,
      [{ categoryId: "c", splitCents: 300 }],
      [expense("t", "c", 300)],
    );
    expect(result.byCategory).toEqual([{ categoryId: "c", myShareCents: 0 }]);
    expect(result.byExpense.get("t")).toBe(0);
  });
});

/** Mulberry32: a small generator with a fixed seed, so every run sees the same 1.000 cases. */
function generator(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

describe("property: everything closes to the cent (NFR3.25)", () => {
  it("1.000 random months", () => {
    const random = generator(20261207);
    const int = (max: number) => Math.floor(random() * (max + 1));
    for (let run = 0; run < 1_000; run += 1) {
      const expenses: SplitExpense[] = [];
      const count = 1 + int(12);
      for (let i = 0; i < count; i += 1) {
        expenses.push(
          expense(`t${String(i).padStart(2, "0")}`, `c${int(3)}`, 1 + int(999_999), 1 + int(27)),
        );
      }
      const byCategory = new Map<string, number>();
      for (const e of expenses) {
        byCategory.set(e.categoryId, (byCategory.get(e.categoryId) ?? 0) + e.amountCents);
      }
      const splitTotal = [...byCategory.values()].reduce((a, b) => a + b, 0);
      const quota = int(splitTotal);
      const result = distributeShare(
        quota,
        [...byCategory].map(([categoryId, splitCents]) => ({ categoryId, splitCents })),
        expenses,
      );
      const categorySum = result.byCategory.reduce((a, c) => a + c.myShareCents, 0);
      expect(categorySum).toBe(quota);
      for (const category of result.byCategory) {
        const own = expenses.filter((e) => e.categoryId === category.categoryId);
        const sum = own.reduce((a, e) => a + (result.byExpense.get(e.transactionId) ?? 0), 0);
        expect(sum).toBe(category.myShareCents);
        for (const e of own) {
          const value = result.byExpense.get(e.transactionId)!;
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(e.amountCents);
        }
      }
    }
  });
});
