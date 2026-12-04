import { describe, expect, it } from "vitest";
import {
  exportWindows,
  monthlyPoints,
  nextMonth,
  previousMonth,
  resolveMonth,
  sixMonthWindow,
} from "./month-window";

// BR19.2, BR19.5, BR19.6, NFR10.12.
// 23h30 of 30/11 in Brasília is 02h30 of 01/12 in UTC: still November.
const NOV_30_LATE = new Date("2026-12-01T02:30:00.000Z");

describe("the 6 months of the summary (BR19.5)", () => {
  it("ends at the chosen month and starts 5 months before, across the year", () => {
    expect(sixMonthWindow("2026-11")).toEqual({ from: "2026-06", to: "2026-11" });
    expect(sixMonthWindow("2026-02")).toEqual({ from: "2025-09", to: "2026-02" });
  });

  it("leaves out the months without any transaction, oldest first (AC3.3.2)", () => {
    const points = monthlyPoints([
      { month: "2026-11", incomeCents: 0, expenseCents: 100 },
      { month: "2026-07", incomeCents: 0, expenseCents: 0 },
      { month: "2026-06", incomeCents: 500, expenseCents: 0 },
    ]);
    expect(points.map((p) => p.month)).toEqual(["2026-06", "2026-11"]);
    expect(monthlyPoints([{ month: "2026-07", incomeCents: 0, expenseCents: 0 }])).toEqual([]);
  });
});

describe("the month of the address (BR19.6)", () => {
  it("is the current month of São Paulo without a month, at 23h30 of the 30th", () => {
    expect(resolveMonth(undefined, NOV_30_LATE)).toBe("2026-11");
    expect(resolveMonth(null, NOV_30_LATE)).toBe("2026-11");
  });

  it("keeps a past month and goes back to the current one for a malformed or future month", () => {
    expect(resolveMonth("2025-01", NOV_30_LATE)).toBe("2025-01");
    expect(resolveMonth("2026-11", NOV_30_LATE)).toBe("2026-11");
    for (const wrong of ["2026-12", "2027-01", "2026-13", "2026-1", "novembro", ["2026-10"], 5]) {
      expect(resolveMonth(wrong, NOV_30_LATE)).toBe("2026-11");
    }
  });

  it("goes back without limit and forward only up to the current month", () => {
    expect(previousMonth("2026-01")).toBe("2025-12");
    expect(nextMonth("2025-12", "2026-11")).toBe("2026-01");
    expect(nextMonth("2026-10", "2026-11")).toBe("2026-11");
    expect(nextMonth("2026-11", "2026-11")).toBeNull();
  });
});

describe("the export windows (NFR10.12)", () => {
  it("covers 10 years in windows of at most 60 months, without gaps or overlaps", () => {
    expect(exportWindows("2016-12", "2026-11")).toEqual([
      { from: "2016-12", to: "2021-11" },
      { from: "2021-12", to: "2026-11" },
    ]);
    expect(exportWindows("2016-11", "2027-02")).toEqual([
      { from: "2016-11", to: "2021-10" },
      { from: "2021-11", to: "2026-10" },
      { from: "2026-11", to: "2027-02" },
    ]);
  });

  it("gives a single window for a single month and none for an inverted range", () => {
    expect(exportWindows("2026-11", "2026-11")).toEqual([{ from: "2026-11", to: "2026-11" }]);
    expect(exportWindows("2026-11", "2026-10")).toEqual([]);
    expect(() => exportWindows("2026-01", "2026-02", 0)).toThrow(RangeError);
  });
});
