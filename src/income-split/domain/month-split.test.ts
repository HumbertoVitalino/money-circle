import { describe, expect, it } from "vitest";
import {
  formatProportion,
  frozenIncomeText,
  frozenText,
  joinNames,
  KEEP_RECORDING_TEXT,
  missingItemText,
  missingReasonOf,
  missingText,
  monthName,
  monthSplitStatus,
  noProfileIncomeText,
} from "./month-split";

describe("what a member is missing (BR2.2, intent 261206 U1)", () => {
  it("is ready with income above zero and the consent", () => {
    expect(missingReasonOf({ incomeCents: 1, hasConsent: true })).toBeNull();
  });

  it("misses the income first, then the consent", () => {
    expect(missingReasonOf({ incomeCents: 0, hasConsent: true })).toBe("no-income");
    expect(missingReasonOf({ incomeCents: 0, hasConsent: false })).toBe("no-income");
    expect(missingReasonOf({ incomeCents: 500_000, hasConsent: false })).toBe("no-consent");
  });
});

describe("state of the month (BR2.3)", () => {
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

describe("texts of the month (BR2.3, AC1.2.2, AC1.2.3)", () => {
  it("names the month and, in text, who is missing what", () => {
    expect(monthName("2026-12")).toBe("dezembro");
    expect(monthName("2026-03")).toBe("março");
    expect(joinNames([])).toBe("");
    expect(joinNames(["Ana", "Beto", "Caio"])).toBe("Ana, Beto e Caio");
    expect(missingItemText("Ana", "no-income", "2026-12")).toBe("a renda de Ana em dezembro");
    expect(missingItemText("Ana", "no-consent", "2026-12")).toBe("o consentimento de Ana");
    expect(missingText("2026-12", [{ name: "Ana", reason: "no-income" }])).toBe(
      "Falta a renda de Ana em dezembro.",
    );
    expect(
      missingText("2026-12", [
        { name: "Ana", reason: "no-income" },
        { name: "Beto", reason: "no-consent" },
      ]),
    ).toBe("Falta a renda de Ana em dezembro e o consentimento de Beto.");
    expect(KEEP_RECORDING_TEXT).toBe("Os gastos continuam sendo registrados.");
    expect(noProfileIncomeText("2026-12")).toBe("Você ainda não tem renda no perfil para dezembro");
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
