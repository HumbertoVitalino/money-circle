import { describe, expect, it } from "vitest";
import {
  isActiveSeries,
  planEnd,
  planForward,
  planOccurrenceDelete,
  seriesStartOf,
  validateEndMonth,
} from "./recurring-rules";

const series = { startMonth: "2026-01", endMonth: null };

describe("BR15.1 series from the recorded transaction", () => {
  it("keeps the day and starts in the month of the date", () => {
    expect(seriesStartOf("2026-01-31")).toEqual({ dayOfMonth: 31, startMonth: "2026-01" });
    expect(seriesStartOf("2026-11-05")).toEqual({ dayOfMonth: 5, startMonth: "2026-11" });
  });
});

describe("F5 active series", () => {
  it("lists a series without an end, or ending after the current month", () => {
    expect(isActiveSeries(series, "2026-11")).toBe(true);
    expect(isActiveSeries({ ...series, endMonth: "2026-12" }, "2026-11")).toBe(true);
    expect(isActiveSeries({ ...series, endMonth: "2026-11" }, "2026-11")).toBe(false);
  });
});

describe("BR15.5 ending from a month", () => {
  it("records the month as the end and removes it and the later ones", () => {
    expect(planEnd(series, "2026-06")).toEqual({ action: "end", month: "2026-06" });
  });

  it("deletes the whole series from the start month on", () => {
    expect(planEnd(series, "2026-01")).toEqual({ action: "delete-all" });
    expect(planEnd(series, "2025-12")).toEqual({ action: "delete-all" });
  });

  it("changes nothing when the series already ends before that month", () => {
    expect(planEnd({ ...series, endMonth: "2026-04" }, "2026-06")).toEqual({ action: "nothing" });
    expect(planEnd({ ...series, endMonth: "2026-08" }, "2026-06")).toEqual({
      action: "end",
      month: "2026-06",
    });
  });

  it("offers only the months from the start on (T11)", () => {
    expect(validateEndMonth(series, "2026-03")).toEqual({ ok: true, value: "2026-03" });
    expect(validateEndMonth(series, "2025-12")).toMatchObject({
      error: { reason: "series.endBeforeStart" },
    });
  });
});

describe("BR15.7 deleting an occurrence", () => {
  it("only this month deletes the occurrence; this and the next ones ends the series", () => {
    expect(planOccurrenceDelete(series, "2026-03", "only")).toEqual({
      action: "delete-occurrence",
    });
    expect(planOccurrenceDelete(series, "2026-03", "forward")).toEqual({
      action: "end",
      month: "2026-03",
    });
    expect(planOccurrenceDelete(series, "2026-01", "forward")).toEqual({ action: "delete-all" });
  });
});

describe("BR15.4 this and the next ones", () => {
  const values = {
    amountCents: 210_000,
    categoryId: "c2",
    description: "Aluguel",
    occurredOn: "2026-03-15",
  };

  it("gives the series the new values and the day of the edited date from that month", () => {
    expect(planForward(series, "2026-03", values)).toEqual({
      ok: true,
      value: {
        fromMonth: "2026-03",
        series: { amountCents: 210_000, categoryId: "c2", description: "Aluguel", dayOfMonth: 15 },
      },
    });
  });

  it("refuses a month before the start of the series", () => {
    expect(planForward(series, "2025-12", values)).toMatchObject({
      error: { reason: "series.monthBefore" },
    });
  });
});
