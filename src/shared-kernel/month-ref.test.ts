import { afterEach, describe, expect, it, vi } from "vitest";
import {
  civilDateInSaoPaulo,
  isCivilDate,
  isMonthRef,
  monthBounds,
  monthOf,
  monthOfDate,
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
