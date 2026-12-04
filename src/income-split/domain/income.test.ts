import { describe, expect, it } from "vitest";
import {
  checkConsent,
  MAX_INCOME_CENTS,
  previousMonth,
  showsDeductionWarning,
  suggestIncome,
  validateIncomeAmount,
  validateIncomeMonth,
  validateVisibility,
} from "./income";

describe("income amount (BR20.3, FR8.8)", () => {
  it("accepts 1 to 999.999.999 cents", () => {
    expect(validateIncomeAmount(1)).toEqual({ ok: true, value: 1 });
    expect(validateIncomeAmount(MAX_INCOME_CENTS)).toEqual({ ok: true, value: MAX_INCOME_CENTS });
  });

  it.each([
    [0, "income.zero"],
    [-5, "income.zero"],
    [MAX_INCOME_CENTS + 1, "income.max"],
    [10.5, "income.invalid"],
    ["600000", "income.invalid"],
    [Number.NaN, "income.invalid"],
  ])("refuses %s with %s", (value, reason) => {
    expect(validateIncomeAmount(value)).toMatchObject({ ok: false, error: { reason } });
  });
});

describe("income month (BR20.3)", () => {
  it("accepts the current and past months, never a future or malformed one", () => {
    expect(validateIncomeMonth("2026-12", "2026-12")).toEqual({ ok: true, value: "2026-12" });
    expect(validateIncomeMonth("2024-01", "2026-12")).toEqual({ ok: true, value: "2024-01" });
    expect(validateIncomeMonth("2027-01", "2026-12")).toMatchObject({
      error: { reason: "income.futureMonth" },
    });
    expect(validateIncomeMonth("2026-13", "2026-12")).toMatchObject({
      error: { reason: "month.invalid" },
    });
  });
});

describe("suggestion of the previous month (BR20.4, AC5.2.1)", () => {
  it("suggests November's income in December when December has none", () => {
    expect(previousMonth("2026-12")).toBe("2026-11");
    expect(previousMonth("2027-01")).toBe("2026-12");
    expect(suggestIncome({ current: null, previous: 600_000 })).toEqual({
      amountCents: 600_000,
      suggested: true,
    });
  });

  it("shows the month's own income when editing, and nothing without either", () => {
    expect(suggestIncome({ current: 650_000, previous: 600_000 })).toEqual({
      amountCents: 650_000,
      suggested: false,
    });
    expect(suggestIncome({ current: null, previous: null })).toEqual({
      amountCents: null,
      suggested: false,
    });
  });
});

describe("visibility and the 2-member warning (BR20.5, AC5.1.3)", () => {
  it("accepts proportion or amount only", () => {
    expect(validateVisibility("proportion")).toEqual({ ok: true, value: "proportion" });
    expect(validateVisibility("amount")).toEqual({ ok: true, value: "amount" });
    expect(validateVisibility("everyone")).toMatchObject({ error: { code: "VALIDATION" } });
  });

  it("warns only with exactly 2 active members", () => {
    expect(showsDeductionWarning(2)).toBe(true);
    expect(showsDeductionWarning(3)).toBe(false);
    expect(showsDeductionWarning(1)).toBe(false);
  });
});

describe("consent (BR20.6, NFR7.15)", () => {
  it("requires the consent on the first income and records it once", () => {
    expect(checkConsent({ hasConsent: false, acceptsNow: false })).toMatchObject({
      error: { reason: "income.consentRequired" },
    });
    expect(checkConsent({ hasConsent: false, acceptsNow: true })).toEqual({
      ok: true,
      value: { recordConsent: true },
    });
    expect(checkConsent({ hasConsent: true, acceptsNow: false })).toEqual({
      ok: true,
      value: { recordConsent: false },
    });
  });
});
