import { describe, expect, it } from "vitest";
import { isIsoDate, isWithin, longDateLabel, shiftIsoDate, shortcutsFor } from "./date-shortcuts";

// Intent 261215 (FR3.2, FR3.3, FR4.3): the rules of the shared date field.

describe("shiftIsoDate", () => {
  it("crosses the turn of the month and of the year", () => {
    expect(shiftIsoDate("2027-01-01", -1)).toBe("2026-12-31");
    expect(shiftIsoDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftIsoDate("2028-03-01", -1)).toBe("2028-02-29");
    expect(shiftIsoDate("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("refuses what is not an ISO date or a whole number of days", () => {
    expect(() => shiftIsoDate("2026-02-30", 1)).toThrow(RangeError);
    expect(() => shiftIsoDate("16/12/2026", 1)).toThrow(RangeError);
    expect(() => shiftIsoDate("2026-12-16", 0.5)).toThrow(RangeError);
  });
});

describe("shortcutsFor (FR3.2, FR4.3)", () => {
  it("offers Hoje and Ontem without limits", () => {
    expect(shortcutsFor("2027-01-01")).toEqual([
      { label: "Hoje", value: "2027-01-01" },
      { label: "Ontem", value: "2026-12-31" },
    ]);
  });

  it("hides Ontem when the field takes no date before today", () => {
    expect(shortcutsFor("2026-12-16", "2026-12-16").map((s) => s.label)).toEqual(["Hoje"]);
  });

  it("hides Hoje when the field ends before today", () => {
    expect(shortcutsFor("2026-12-16", undefined, "2026-12-15").map((s) => s.label)).toEqual([
      "Ontem",
    ]);
    expect(shortcutsFor("2026-12-16", undefined, "2026-12-01")).toEqual([]);
  });

  it("compares limits as calendar dates", () => {
    expect(isWithin("2026-12-16", "2026-12-16", "2026-12-16")).toBe(true);
    expect(isWithin("2026-12-17", undefined, "2026-12-16")).toBe(false);
    expect(isWithin("2026-12-15", "2026-12-16")).toBe(false);
  });
});

describe("longDateLabel (FR3.3)", () => {
  it("writes the date in Brazilian Portuguese, whatever the time zone", () => {
    expect(longDateLabel("2026-12-14")).toBe("seg., 14 de dez.");
    expect(longDateLabel("2026-12-10", "2026-12-16")).toBe("qui., 10 de dez.");
  });

  it("adds the year to a date of another year", () => {
    expect(longDateLabel("2025-12-14", "2026-12-16")).toBe("dom., 14 de dez. de 2025");
  });

  it("knows a real ISO date", () => {
    expect(isIsoDate("2026-12-16")).toBe(true);
    expect(isIsoDate("2026-13-01")).toBe(false);
    expect(isIsoDate("")).toBe(false);
  });
});
