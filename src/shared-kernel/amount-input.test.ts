import { describe, expect, it } from "vitest";
import { formatAmountInput, normalizeAmountInput, parseAmountInput } from "./amount-input";

describe("typed amount to cents (BR4.2, AC2.1.3)", () => {
  it.each([
    ["50", 5000],
    ["12,345", 1234],
    ["12,3", 1230],
    ["12,30", 1230],
    ["0,05", 5],
    [",5", 50],
    ["1.234,56", 123456],
    ["R$ 9.999.999,99", 999_999_999],
    ["", 0],
    ["abc", 0],
    ["0", 0],
  ])("%j is %i cents", (raw, cents) => {
    expect(parseAmountInput(raw)).toBe(cents);
  });

  it.each([
    ["12,345", "12,34"],
    ["1234", "1.234"],
    ["1234,5", "1.234,5"],
    ["007", "7"],
    [",9", "0,9"],
    ["1,2,3", "1,23"],
    ["", ""],
  ])("shows %j as %j, never three decimals", (raw, shown) => {
    expect(normalizeAmountInput(raw)).toBe(shown);
  });

  it("stores what is shown", () => {
    const shown = normalizeAmountInput("12,345");
    expect(parseAmountInput(shown)).toBe(parseAmountInput("12,345"));
  });

  it("keeps the value an integer even for long inputs", () => {
    const cents = parseAmountInput("99999999999999,99");
    expect(Number.isSafeInteger(cents)).toBe(true);
  });
});

describe("cents to the field's text (intent 261206, U1: the amount of a source)", () => {
  it.each([
    [600_000, "6.000,00"],
    [5, "0,05"],
    [0, "0,00"],
    [999_999_999, "9.999.999,99"],
  ])("shows %i as %j and reads it back", (cents, shown) => {
    expect(formatAmountInput(cents)).toBe(shown);
    expect(parseAmountInput(formatAmountInput(cents))).toBe(cents);
  });

  it.each([1.5, -1, Number.NaN])("refuses %d, which is not integer cents", (cents) => {
    expect(() => formatAmountInput(cents)).toThrow(RangeError);
  });
});
