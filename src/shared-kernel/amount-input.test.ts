import { describe, expect, it } from "vitest";
import {
  amountFromDigits,
  formatAmountInput,
  normalizeAmountInput,
  parseAmountInput,
} from "./amount-input";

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

describe("digits entering from the right, as in banking apps (intent 261215, FR5)", () => {
  it("shows 1, 2, 5 and 0 as 0,01, 0,12, 1,25 and 12,50 (FR5.2)", () => {
    const shown: string[] = [];
    let text = "";
    for (const digit of ["1", "2", "5", "0"]) {
      const next = amountFromDigits(text + digit);
      text = next.text;
      shown.push(text);
    }
    expect(shown).toEqual(["0,01", "0,12", "1,25", "12,50"]);
    expect(amountFromDigits(text).cents).toBe(1250);
  });

  it("removing the last digit of 12,50 gives 1,25 (FR5.2)", () => {
    expect(amountFromDigits("12,5")).toEqual({ text: "1,25", cents: 125 });
  });

  it("groups the thousands up to the maximum (FR5.3)", () => {
    expect(amountFromDigits("1234567,89")).toEqual({ text: "1.234.567,89", cents: 123_456_789 });
    expect(amountFromDigits("999999999")).toEqual({ text: "9.999.999,99", cents: 999_999_999 });
  });

  it("ignores a tenth digit (FR5.3)", () => {
    expect(amountFromDigits("9.999.999,991")).toEqual({ text: "9.999.999,99", cents: 999_999_999 });
  });

  it("takes only the digits of a pasted text (FR5.6)", () => {
    expect(amountFromDigits("R$ 12,50")).toEqual({ text: "12,50", cents: 1250 });
    expect(amountFromDigits("abc")).toEqual({ text: "", cents: 0 });
  });

  it("is the empty field without a digit, and drops leading zeros", () => {
    expect(amountFromDigits("")).toEqual({ text: "", cents: 0 });
    expect(amountFromDigits("0,0")).toEqual({ text: "", cents: 0 });
    expect(amountFromDigits("0,012")).toEqual({ text: "0,12", cents: 12 });
  });

  it("keeps the cents an integer (NFR1)", () => {
    expect(Number.isSafeInteger(amountFromDigits("99999999999999999").cents)).toBe(true);
  });
});
