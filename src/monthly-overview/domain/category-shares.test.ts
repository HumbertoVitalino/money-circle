import { describe, expect, it } from "vitest";
import { categoryShares, type CategorySpend, percentOf } from "./category-shares";

// BR19.3, BR19.4, NFR5.3, Q1, Q2: integer percents that add up to exactly 100.
const OUTRAS = { categoryId: "c-outras", name: "Outras" };

function spend(name: string, totalCents: number, categoryId = `c-${name}`): CategorySpend {
  return { categoryId, name, totalCents };
}

const sumOf = (shares: { percent: number }[]) => shares.reduce((t, s) => t + s.percent, 0);

describe("categoryShares", () => {
  it("gives 100% to a single category", () => {
    expect(categoryShares([spend("Moradia", 200_000)], OUTRAS)).toEqual([
      { categoryId: "c-Moradia", name: "Moradia", totalCents: 200_000, percent: 100 },
    ]);
  });

  it("splits three thirds as 33 + 33 + 33 and shows Outras with R$ 0,00 and the remaining 1% (Q2)", () => {
    const shares = categoryShares(
      [spend("Mercado", 100), spend("Lazer", 100), spend("Contas", 100)],
      OUTRAS,
    );
    // Same amount: by name, in Portuguese order.
    expect(shares.map((s) => [s.name, s.totalCents, s.percent])).toEqual([
      ["Contas", 100, 33],
      ["Lazer", 100, 33],
      ["Mercado", 100, 33],
      ["Outras", 0, 1],
    ]);
    expect(sumOf(shares)).toBe(100);
  });

  it("adds the remainder to Outras when it had expenses (AC3.2.1)", () => {
    // R$ 2.000,00 in Moradia and R$ 1.765,44 in the rest: 53% + 46% + 1 to Outras.
    const shares = categoryShares(
      [spend("Moradia", 200_000), spend("Outras", 176_544, "c-outras")],
      OUTRAS,
    );
    expect(shares.map((s) => [s.name, s.percent])).toEqual([
      ["Moradia", 53],
      ["Outras", 47],
    ]);
  });

  it("gives the remainder to the largest bar when the organizer has no Outras", () => {
    const shares = categoryShares(
      [spend("Mercado", 100), spend("Lazer", 100), spend("Contas", 101)],
      null,
    );
    expect(shares.map((s) => [s.name, s.percent])).toEqual([
      ["Contas", 34],
      ["Lazer", 33],
      ["Mercado", 33],
    ]);
  });

  it("keeps 40 categories, from the largest, adding up to exactly 100 (Q1)", () => {
    const spends = Array.from({ length: 40 }, (_, i) =>
      spend(`Categoria ${String(i + 1).padStart(2, "0")}`, 1_000 + i * 7),
    );
    const shares = categoryShares(spends, null);
    expect(shares).toHaveLength(40);
    expect(sumOf(shares)).toBe(100);
    expect(shares[0]!.name).toBe("Categoria 40");
    for (const share of shares) expect(Number.isInteger(share.percent)).toBe(true);
    const totals = shares.map((s) => s.totalCents);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
  });

  it("answers no bar for a month without expenses and leaves zero totals out", () => {
    expect(categoryShares([], OUTRAS)).toEqual([]);
    expect(categoryShares([spend("Mercado", 0)], OUTRAS)).toEqual([]);
    expect(categoryShares([spend("Mercado", 0), spend("Lazer", 5)], OUTRAS)).toEqual([
      { categoryId: "c-Lazer", name: "Lazer", totalCents: 5, percent: 100 },
    ]);
  });

  it("refuses amounts that are not integer cents (NFR5)", () => {
    expect(() => categoryShares([spend("Mercado", 10.5)], OUTRAS)).toThrow(RangeError);
    expect(() => categoryShares([spend("Mercado", -1)], OUTRAS)).toThrow(RangeError);
  });
});

describe("percentOf", () => {
  it("rounds down exactly, even beyond the float precision of part × 100", () => {
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(2, 3)).toBe(66);
    expect(percentOf(0, 0)).toBe(0);
    const max = Number.MAX_SAFE_INTEGER;
    expect(percentOf(max - 1, max)).toBe(99);
    expect(percentOf(max, max)).toBe(100);
  });
});
