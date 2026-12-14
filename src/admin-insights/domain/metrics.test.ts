import { describe, expect, it } from "vitest";
import {
  completeSeries,
  errorRatePerMille,
  FUNNEL_METRICS,
  SERIES_METRICS,
  seriesDaysFrom,
} from "./metrics";

describe("the catalog of numbers (FR3.4, FR3.7)", () => {
  it("lists the funnel in the panel's order, with pt-BR labels", () => {
    expect(FUNNEL_METRICS.map((entry) => entry.label)).toEqual([
      "Cadastros enviados",
      "Contas ativadas",
      "Aceites no cadastro",
      "Aceites em “Antes de começar”",
      "Organizadores compartilhados criados",
      "Convites enviados",
      "Convites aceitos",
      "Pessoas com o primeiro gasto",
    ]);
  });

  it("the series has the funnel and Gastos registrados, nothing else", () => {
    expect(SERIES_METRICS).toHaveLength(9);
    expect(SERIES_METRICS.at(-1)).toEqual({
      metric: "expenses_recorded",
      label: "Gastos registrados",
    });
  });
});

describe("seriesDaysFrom (FR3.7)", () => {
  it("is 90 only when the address asks for 90", () => {
    expect(seriesDaysFrom("90")).toBe(90);
    expect(seriesDaysFrom(["90", "30"])).toBe(90);
  });

  it.each([undefined, "", "30", "7", "abc", "90 ", ["7"]])("is 30 for %j", (value) => {
    expect(seriesDaysFrom(value)).toBe(30);
  });
});

describe("errorRatePerMille (FR3.6)", () => {
  it("is the unexpected errors in tenths of a percent, rounded half up", () => {
    expect(errorRatePerMille(2000, 10)).toBe(5); // 0,5%
    expect(errorRatePerMille(3, 1)).toBe(333); // 33,3%
    expect(errorRatePerMille(3, 2)).toBe(667); // 66,7%
    expect(errorRatePerMille(2000, 1)).toBe(1); // 0,05% rounds up to 0,1%
    expect(errorRatePerMille(100, 0)).toBe(0);
    expect(errorRatePerMille(7, 7)).toBe(1000);
  });

  it("is null on a day without any request, without dividing by zero", () => {
    expect(errorRatePerMille(0, 0)).toBeNull();
    expect(errorRatePerMille(0, 3)).toBeNull();
  });
});

describe("completeSeries (FR3.7)", () => {
  it("answers every day of the window, with no record as null, never zero", () => {
    const result = completeSeries("2026-12-10", "2026-12-12", [
      { day: "2026-12-10", metric: "signups", value: 0 },
      { day: "2026-12-12", metric: "signups", value: 4 },
      { day: "2026-12-12", metric: "expenses_recorded", value: 7 },
    ]);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.map((d) => d.day)).toEqual(["2026-12-10", "2026-12-11", "2026-12-12"]);
    expect(result.value[0]!.values.signups).toBe(0);
    expect(result.value[1]!.values.signups).toBeNull();
    expect(result.value[1]!.values.expenses_recorded).toBeNull();
    expect(result.value[2]!.values).toMatchObject({ signups: 4, expenses_recorded: 7 });
    expect(Object.keys(result.value[2]!.values)).toHaveLength(9);
  });

  it("an empty series is a window of days without any record", () => {
    const result = completeSeries("2026-11-13", "2026-12-12", []);
    expect(result.ok && result.value).toHaveLength(30);
    expect(
      result.ok && result.value.every((d) => Object.values(d.values).every((v) => v === null)),
    ).toBe(true);
  });

  it("crosses month and year ends, and ignores rows outside the window", () => {
    const result = completeSeries("2026-12-30", "2027-01-02", [
      { day: "2026-12-29", metric: "signups", value: 9 },
    ]);
    expect(result.ok && result.value.map((d) => d.day)).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(result.ok && result.value.some((d) => d.values.signups === 9)).toBe(false);
  });

  it.each([
    ["2026-12-12", "2026-12-10"],
    ["2026-02-30", "2026-03-01"],
    ["12/12/2026", "2026-12-12"],
  ])("refuses the window %s to %s", (from, to) => {
    expect(completeSeries(from, to, [])).toEqual({
      ok: false,
      error: { code: "VALIDATION", reason: "admin.seriesRange" },
    });
  });
});
