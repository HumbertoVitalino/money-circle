import { describe, expect, it } from "vitest";
import { formatBRL, formatSignedBRL } from "./format-brl";

const NBSP = " ";

describe("formatBRL (FR10.1)", () => {
  it.each([
    [123456, `R$${NBSP}1.234,56`],
    [5000, `R$${NBSP}50,00`],
    [1, `R$${NBSP}0,01`],
    [0, `R$${NBSP}0,00`],
    [999_999_999, `R$${NBSP}9.999.999,99`],
  ])("formats %i cents as %s", (cents, text) => {
    expect(formatBRL(cents)).toBe(text);
  });

  it("is the same as Intl.NumberFormat pt-BR for BRL", () => {
    const intl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
    expect(formatBRL(123456)).toBe(intl.format(1234.56));
  });

  it("formats negative amounts", () => {
    expect(formatBRL(-505)).toBe(`-R$${NBSP}5,05`);
  });

  it("refuses non-integer cents", () => {
    expect(() => formatBRL(12.5)).toThrow(RangeError);
  });

  it("writes the sign explicitly: − for expenses, + for incomes", () => {
    expect(formatSignedBRL(5000, "expense")).toBe(`− R$${NBSP}50,00`);
    expect(formatSignedBRL(5000, "income")).toBe(`+ R$${NBSP}50,00`);
  });
});
