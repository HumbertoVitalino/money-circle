import { describe, expect, it } from "vitest";
import {
  addCents,
  centsFromDb,
  largestRemainder,
  splitProportionally,
  subCents,
  sumCents,
} from "./money";

// Intent 261206, U4 (NFR3.24): the cents helpers answer OVERFLOW outside the safe integer range
// instead of a rounded number; the largest remainder closes to the cent; the Divisão keeps its
// order of BR2.4.
const MAX = Number.MAX_SAFE_INTEGER;

describe("addCents, subCents and sumCents", () => {
  it("add and subtract exactly, negative results included", () => {
    expect(addCents(150, 250)).toEqual({ ok: true, cents: 400 });
    expect(subCents(100, 350)).toEqual({ ok: true, cents: -250 });
    expect(sumCents([1, 2, 3])).toEqual({ ok: true, cents: 6 });
    expect(sumCents([])).toEqual({ ok: true, cents: 0 });
  });

  it("answer OVERFLOW at the edge of the safe range", () => {
    expect(addCents(MAX, 0)).toEqual({ ok: true, cents: MAX });
    expect(addCents(MAX, 1)).toEqual({ ok: false, error: "OVERFLOW" });
    expect(subCents(-MAX, 1)).toEqual({ ok: false, error: "OVERFLOW" });
    expect(sumCents([MAX, 1, -5])).toEqual({ ok: false, error: "OVERFLOW" });
  });

  it("refuse an input that is not a safe integer", () => {
    expect(addCents(0.5, 1)).toEqual({ ok: false, error: "OVERFLOW" });
    expect(subCents(1, Number.NaN)).toEqual({ ok: false, error: "OVERFLOW" });
  });
});

describe("centsFromDb", () => {
  it("converts bigint text, bigint and safe numbers exactly", () => {
    expect(centsFromDb("9999999999")).toEqual({ ok: true, cents: 9_999_999_999 });
    expect(centsFromDb(" -42 ")).toEqual({ ok: true, cents: -42 });
    expect(centsFromDb(10n)).toEqual({ ok: true, cents: 10 });
    expect(centsFromDb(7)).toEqual({ ok: true, cents: 7 });
    expect(centsFromDb(String(MAX))).toEqual({ ok: true, cents: MAX });
  });

  it("answers OVERFLOW beyond the safe range or for anything that is not an integer", () => {
    expect(centsFromDb("9007199254740992")).toEqual({ ok: false, error: "OVERFLOW" });
    expect(centsFromDb(BigInt(MAX) + 1n)).toEqual({ ok: false, error: "OVERFLOW" });
    expect(centsFromDb("12.5")).toEqual({ ok: false, error: "OVERFLOW" });
    expect(centsFromDb("abc")).toEqual({ ok: false, error: "OVERFLOW" });
    expect(centsFromDb(1.5)).toEqual({ ok: false, error: "OVERFLOW" });
  });
});

describe("largestRemainder (BR3.6)", () => {
  const byIndex = (a: number, b: number) => a - b;

  it("gives the leftover cents to the largest remainders", () => {
    // 100 over 200 and 100: 66 r 200, 33 r 100; the leftover goes to the first.
    expect(largestRemainder(100, [200, 100], byIndex)).toEqual([67, 33]);
  });

  it("breaks a tie of remainders by the given order", () => {
    expect(largestRemainder(1, [1, 1], byIndex)).toEqual([1, 0]);
    expect(largestRemainder(1, [1, 1], (a, b) => b - a)).toEqual([0, 1]);
  });

  it("never gives a cent to a zero weight, and answers zeros without weights", () => {
    expect(largestRemainder(5, [0, 3], byIndex)).toEqual([0, 5]);
    expect(largestRemainder(5, [0, 0], byIndex)).toEqual([0, 0]);
    expect(largestRemainder(5, [], byIndex)).toEqual([]);
  });

  it("refuses a negative total or weight", () => {
    expect(() => largestRemainder(-1, [1], byIndex)).toThrow();
    expect(() => largestRemainder(1, [-1], byIndex)).toThrow();
  });
});

describe("the Divisão keeps the order of BR2.4", () => {
  it("still gives the leftover to the largest income, then the earliest consent", () => {
    const shares = splitProportionally(100, [
      { id: "b", incomeCents: 1, consentAcceptedAt: "2026-01-02" },
      { id: "a", incomeCents: 1, consentAcceptedAt: "2026-01-01" },
      { id: "c", incomeCents: 1, consentAcceptedAt: "2026-01-03" },
    ]);
    expect(shares.map((s) => s.shareCents)).toEqual([33, 34, 33]);
  });
});
