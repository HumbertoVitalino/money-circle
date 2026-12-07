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
  monthReadiness,
  monthSplitStatus,
  noProfileIncomeText,
} from "./month-split";

describe("what a member is missing (BR2.2 of U1, BR3.6 of U2)", () => {
  it("is ready with a source in force and the consent, even at income zero", () => {
    expect(missingReasonOf({ hasSource: true, hasConsent: true })).toBeNull();
  });

  it("misses the income (no source in force) first, then the consent", () => {
    expect(missingReasonOf({ hasSource: false, hasConsent: true })).toBe("no-income");
    expect(missingReasonOf({ hasSource: false, hasConsent: false })).toBe("no-income");
    expect(missingReasonOf({ hasSource: true, hasConsent: false })).toBe("no-consent");
  });
});

describe("readiness of the month (BR3.6, D-01)", () => {
  const member = (incomeCents: number, hasSource = true, hasConsent = true) => ({
    incomeCents,
    hasSource,
    hasConsent,
  });

  it("a member at zero is ready while the sum is above zero", () => {
    expect(monthReadiness([member(0), member(100)])).toEqual({
      reasons: [null, null],
      ready: true,
    });
  });

  it("everyone ready at zero waits, with 'no-income' for everyone", () => {
    expect(monthReadiness([member(0), member(0), member(0)])).toEqual({
      reasons: ["no-income", "no-income", "no-income"],
      ready: false,
    });
  });

  it("zero without consent is 'no-consent'; no source in force is 'no-income'", () => {
    expect(monthReadiness([member(0, true, false), member(100), member(0, false)])).toEqual({
      reasons: ["no-consent", null, "no-income"],
      ready: false,
    });
  });

  it("no member: not ready", () => {
    expect(monthReadiness([])).toEqual({ reasons: [], ready: false });
  });

  it("property: ready exactly when everyone has a source and consent and the sum is above zero", () => {
    let state = 20261207;
    const next = (max: number) => {
      state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
      return state % (max + 1);
    };
    for (let run = 0; run < 1_000; run += 1) {
      const members = Array.from({ length: 1 + next(5) }, () =>
        member(next(2) === 0 ? 0 : next(1_000), next(5) !== 0, next(5) !== 0),
      );
      const { reasons, ready } = monthReadiness(members);
      const sum = members.reduce((acc, m) => acc + m.incomeCents, 0);
      const allReady = members.every((m) => m.hasSource && m.hasConsent);
      expect(ready).toBe(allReady && sum > 0);
      if (allReady && sum === 0) expect(new Set(reasons)).toEqual(new Set(["no-income"]));
      for (const [index, m] of members.entries()) {
        if (!m.hasSource) expect(reasons[index]).toBe("no-income");
      }
    }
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
