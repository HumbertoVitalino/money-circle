import { describe, expect, it } from "vitest";
import {
  formatProportion,
  frozenIncomeText,
  frozenText,
  joinNames,
  missingText,
  monthName,
  monthSplitStatus,
  pastMonthWarning,
  pendingBannerText,
} from "./month-split";

describe("state of the month (BR20.10)", () => {
  it("is the first state that applies: frozen, missing, no split, complete", () => {
    expect(monthSplitStatus({ frozen: true, missingCount: 2, splitTotalCents: 0 })).toBe("frozen");
    expect(monthSplitStatus({ frozen: false, missingCount: 1, splitTotalCents: 500 })).toBe(
      "missing",
    );
    expect(monthSplitStatus({ frozen: false, missingCount: 0, splitTotalCents: 0 })).toBe(
      "no-split",
    );
    expect(monthSplitStatus({ frozen: false, missingCount: 0, splitTotalCents: 1 })).toBe(
      "complete",
    );
  });
});

describe("texts of the month (BR20.9, BR20.10, AC5.2.2, AC5.5.1)", () => {
  it("names the month and everyone missing", () => {
    expect(monthName("2026-12")).toBe("dezembro");
    expect(monthName("2026-03")).toBe("março");
    expect(joinNames([])).toBe("");
    expect(joinNames(["Ana", "Beto", "Caio"])).toBe("Ana, Beto e Caio");
    expect(missingText("2026-12", ["Ana"])).toBe("Falta a renda de dezembro de Ana");
    expect(missingText("2026-12", ["Ana", "Beto"])).toBe("Falta a renda de dezembro de Ana e Beto");
    expect(pendingBannerText("2026-12", ["Ana"])).toBe(
      "Ana ainda não informou a renda de dezembro",
    );
    expect(pendingBannerText("2026-12", ["Ana", "Beto"])).toBe(
      "Ana e Beto ainda não informaram a renda de dezembro",
    );
  });

  it("says why the month was frozen, never naming an ex-member", () => {
    expect(frozenText("left", "ex-membro")).toBe("Divisão guardada quando um membro saiu");
    expect(frozenText("removed", "ex-membro")).toBe(
      "Divisão guardada quando um membro foi removido",
    );
    expect(frozenText("account-deleted", "ex-membro")).toBe(
      "Divisão guardada quando um membro excluiu a conta",
    );
    expect(frozenText("consent-withdrawn", "Ana")).toBe(
      "Divisão guardada quando Ana parou de usar a renda",
    );
    expect(frozenIncomeText("left", "ex-membro")).toBe(
      "Esta divisão foi guardada quando um membro saiu e não muda mais",
    );
  });
});

describe("past month warning (BR20.11, AC5.6.1)", () => {
  const base = { month: "2026-10", currentMonth: "2026-12", status: "complete" as const };

  it("warns before changing the income of a past month already computed", () => {
    expect(pastMonthWarning({ ...base, changing: true })).toBe("As cotas de outubro vão mudar");
    expect(pastMonthWarning({ ...base, status: "no-split", changing: true })).toBe(
      "As cotas de outubro vão mudar",
    );
  });

  it("does not warn in the current month, while someone is missing, or when nothing changes", () => {
    expect(pastMonthWarning({ ...base, month: "2026-12", changing: true })).toBeNull();
    expect(pastMonthWarning({ ...base, status: "missing", changing: true })).toBeNull();
    expect(pastMonthWarning({ ...base, changing: false })).toBeNull();
  });
});

describe("proportion with one decimal place (BR20.8)", () => {
  it.each([
    [6_000, "60,0%"],
    [10_000, "100,0%"],
    [6_667, "66,7%"],
    [3_333, "33,3%"],
    [5, "0,1%"],
    [0, "0,0%"],
  ])("%i basis points read %s", (basisPoints, text) => {
    expect(formatProportion(basisPoints)).toBe(text);
  });
});
