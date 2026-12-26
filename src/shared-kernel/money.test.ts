import { describe, expect, it } from "vitest";
import { InvalidMoneyError, MAX_TRANSACTION_CENTS, Money, splitCents, sumMoney } from "./money";

describe("splitCents (BR17.3, NFR5.2)", () => {
  it.each([
    [10_000, 3, [3333, 3333, 3334]],
    [2, 2, [1, 1]],
    [15_000 * 10, 10, Array<number>(10).fill(15_000)],
    [MAX_TRANSACTION_CENTS, 24, [...Array<number>(23).fill(41_666_666), 41_666_681]],
  ])("splits %i cents in %i parts that add up exactly", (total, parts, expected) => {
    const split = splitCents(total, parts);
    expect(split).toEqual(expected);
    expect(split.reduce((sum, value) => sum + value, 0)).toBe(total);
    expect(split.every(Number.isSafeInteger)).toBe(true);
  });

  it("refuses a fractional or negative total and a part count below 1", () => {
    expect(() => splitCents(10.5, 2)).toThrow(InvalidMoneyError);
    expect(() => splitCents(-1, 2)).toThrow(InvalidMoneyError);
    expect(() => splitCents(100, 0)).toThrow(RangeError);
    expect(() => splitCents(100, 1.5)).toThrow(RangeError);
  });
});

describe("Money (NFR5.1)", () => {
  it("holds integer cents at the transaction limits", () => {
    expect(Money.ofCents(1).isValidTransactionAmount()).toBe(true);
    expect(Money.ofCents(MAX_TRANSACTION_CENTS).isValidTransactionAmount()).toBe(true);
    expect(MAX_TRANSACTION_CENTS).toBe(999_999_999);
    expect(Money.ofCents(0).isValidTransactionAmount()).toBe(false);
    expect(Money.ofCents(MAX_TRANSACTION_CENTS + 1).isValidTransactionAmount()).toBe(false);
  });

  it.each([0.5, 12.34, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    "refuses %s as cents",
    (value) => {
      expect(() => Money.ofCents(value)).toThrow(InvalidMoneyError);
    },
  );

  it("sums 300 transactions at the maximum amount exactly", () => {
    const total = sumMoney(Array.from({ length: 300 }, () => Money.ofCents(MAX_TRANSACTION_CENTS)));
    expect(total.cents).toBe(299_999_999_700);
    expect(Number.isSafeInteger(total.cents)).toBe(true);
  });

  it("refuses a sum above the safe integer range", () => {
    const big = Money.ofCents(Number.MAX_SAFE_INTEGER);
    expect(() => big.add(Money.ofCents(1))).toThrow(InvalidMoneyError);
  });

  it("adds, subtracts and compares", () => {
    const a = Money.ofCents(1050);
    expect(a.add(Money.ofCents(50)).cents).toBe(1100);
    expect(a.subtract(Money.ofCents(2000)).cents).toBe(-950);
    expect(a.equals(Money.ofCents(1050))).toBe(true);
    expect(sumMoney([]).equals(Money.zero())).toBe(true);
  });
});
