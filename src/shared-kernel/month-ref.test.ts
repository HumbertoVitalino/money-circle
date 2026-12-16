import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addMonths,
  civilDateInSaoPaulo,
  dateInMonth,
  dayOfDate,
  effectiveDay,
  isCivilDate,
  isMonthRef,
  lastDayOfMonth,
  monthBounds,
  monthDistance,
  monthOf,
  monthOfDate,
  monthRange,
  previousCivilDate,
} from "./month-ref";

afterEach(() => {
  vi.useRealTimers();
});

describe("MonthRef in America/Sao_Paulo (FR7.6, BR4.4)", () => {
  it("23h30 of 30/11 in Brasília is November, though it is December in UTC", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T02:30:00.000Z")); // 30/11 23:30 in Brasília (UTC−3)
    expect(civilDateInSaoPaulo(new Date())).toBe("2026-11-30");
    expect(monthOf(new Date())).toBe("2026-11");
  });

  it("00h10 of 01/12 in Brasília is December", () => {
    expect(civilDateInSaoPaulo(new Date("2026-12-01T03:10:00.000Z"))).toBe("2026-12-01");
    expect(monthOf(new Date("2026-12-01T03:10:00.000Z"))).toBe("2026-12");
  });

  it("gives the bounds of a month, across the year end", () => {
    expect(monthBounds("2026-11")).toEqual({ fromDate: "2026-11-01", toDate: "2026-12-01" });
    expect(monthBounds("2026-12")).toEqual({ fromDate: "2026-12-01", toDate: "2027-01-01" });
    expect(() => monthBounds("2026-13")).toThrow(RangeError);
  });

  it("validates month and date strings", () => {
    expect(isMonthRef("2026-11")).toBe(true);
    expect(isMonthRef("2026-1")).toBe(false);
    expect(isMonthRef("2026-00")).toBe(false);
    expect(isMonthRef(202611)).toBe(false);
    expect(isCivilDate("2026-11-28")).toBe(true);
    expect(isCivilDate("2026-11-32")).toBe(false);
    expect(monthOfDate("2026-11-28")).toBe("2026-11");
  });

  it("finds the previous day, across month and year", () => {
    expect(previousCivilDate("2026-11-28")).toBe("2026-11-27");
    expect(previousCivilDate("2026-03-01")).toBe("2026-02-28");
    expect(previousCivilDate("2027-01-01")).toBe("2026-12-31");
  });
});

describe("months of U4 (BR15.2, BR17.2)", () => {
  it("knows the last day of each month, leap years included", () => {
    expect(lastDayOfMonth("2027-02")).toBe(28);
    expect(lastDayOfMonth("2028-02")).toBe(29);
    expect(lastDayOfMonth("2100-02")).toBe(28);
    expect(lastDayOfMonth("2026-04")).toBe(30);
    expect(lastDayOfMonth("2026-12")).toBe(31);
  });

  it("puts the day 31 on the last day of shorter months (BR15.2)", () => {
    expect(effectiveDay("2027-02", 31)).toBe(28);
    expect(effectiveDay("2026-04", 31)).toBe(30);
    expect(effectiveDay("2026-05", 31)).toBe(31);
    expect(effectiveDay("2026-05", 10)).toBe(10);
    expect(dateInMonth("2027-02", 30)).toBe("2027-02-28");
    expect(dateInMonth("2026-03", 5)).toBe("2026-03-05");
    expect(() => effectiveDay("2026-05", 0)).toThrow(RangeError);
    expect(() => effectiveDay("2026-05", 32)).toThrow(RangeError);
  });

  it("adds months across the year, forwards and backwards", () => {
    expect(addMonths("2026-11", 3)).toBe("2027-02");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2026-11", 0)).toBe("2026-11");
    expect(addMonths("2026-11", 120)).toBe("2036-11");
    expect(() => addMonths("2026-11", 1.5)).toThrow(RangeError);
    expect(() => addMonths("2026-13", 1)).toThrow(RangeError);
  });

  it("counts the distance between months and lists a range, both ends included", () => {
    expect(monthDistance("2026-11", "2027-01")).toBe(2);
    expect(monthDistance("2027-01", "2026-11")).toBe(-2);
    expect(monthRange("2026-11", "2027-02")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
    expect(monthRange("2026-11", "2026-11")).toEqual(["2026-11"]);
    expect(monthRange("2026-12", "2026-11")).toEqual([]);
    expect(dayOfDate("2026-11-09")).toBe(9);
  });
});
