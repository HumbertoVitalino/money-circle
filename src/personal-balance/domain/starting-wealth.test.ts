import { describe, expect, it } from "vitest";
import {
  checkBalanceMonth,
  MAX_STARTING_WEALTH_CENTS,
  startMonthFor,
  validateStartingWealth,
} from "./starting-wealth";

// Intent 261206, U4: BR1.1 (range), BR1.2 (start month fixed), BR1.3 (month before the start).
const NOW = new Date("2026-12-07T15:00:00Z");

describe("validateStartingWealth (BR1.1)", () => {
  it("accepts zero and the largest value", () => {
    expect(validateStartingWealth(0)).toEqual({ ok: true, value: 0 });
    expect(validateStartingWealth(MAX_STARTING_WEALTH_CENTS)).toEqual({
      ok: true,
      value: 9_999_999_999,
    });
  });

  it("refuses a negative value with its own reason", () => {
    expect(validateStartingWealth(-1)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "startingWealth.negative" },
    });
  });

  it("refuses one cent above the largest, a fraction and a non-number", () => {
    expect(validateStartingWealth(MAX_STARTING_WEALTH_CENTS + 1)).toMatchObject({
      ok: false,
      error: { reason: "startingWealth.tooLarge" },
    });
    for (const bad of [10.5, Number.NaN, "100", null]) {
      expect(validateStartingWealth(bad)).toMatchObject({
        ok: false,
        error: { reason: "startingWealth.invalid", fields: [{ field: "amountCents" }] },
      });
    }
  });
});

describe("startMonthFor (BR1.2)", () => {
  it("is the current month in São Paulo the first time", () => {
    // 23h30 of 30/11 in Brasília is still November.
    expect(startMonthFor(null, new Date("2026-12-01T02:30:00Z"))).toBe("2026-11");
  });

  it("never changes once informed", () => {
    expect(startMonthFor({ startMonth: "2025-03" }, NOW)).toBe("2025-03");
  });
});

describe("checkBalanceMonth (BR1.3, contract 5)", () => {
  it("accepts the start month and the current one", () => {
    expect(checkBalanceMonth("2026-01", "2026-01", NOW)).toEqual({ ok: true, value: "2026-01" });
    expect(checkBalanceMonth("2026-12", "2026-01", NOW)).toEqual({ ok: true, value: "2026-12" });
  });

  it("answers month.beforeStart before the start", () => {
    expect(checkBalanceMonth("2025-12", "2026-01", NOW)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "month.beforeStart" },
    });
  });

  it("answers month.invalid for a malformed or future month", () => {
    for (const bad of ["2026-13", "2026-1", 202612, "2027-01"]) {
      expect(checkBalanceMonth(bad, "2026-01", NOW)).toMatchObject({
        ok: false,
        error: { reason: "month.invalid" },
      });
    }
  });
});
