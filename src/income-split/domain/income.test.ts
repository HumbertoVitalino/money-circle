import { describe, expect, it } from "vitest";
import {
  consentText,
  DEFAULT_VISIBILITY,
  showsDeductionWarning,
  validateVisibility,
} from "./income";

describe("visibility and the 2-member warning (BR3.1, BR3.2)", () => {
  it("accepts proportion or amount only, proportion by default", () => {
    expect(DEFAULT_VISIBILITY).toBe("proportion");
    expect(validateVisibility("proportion")).toEqual({ ok: true, value: "proportion" });
    expect(validateVisibility("amount")).toEqual({ ok: true, value: "amount" });
    expect(validateVisibility("everyone")).toMatchObject({
      error: { code: "VALIDATION", reason: "income.visibility" },
    });
    expect(validateVisibility(undefined)).toMatchObject({ ok: false });
  });

  it("warns only with exactly 2 active members", () => {
    expect(showsDeductionWarning(2)).toBe(true);
    expect(showsDeductionWarning(3)).toBe(false);
    expect(showsDeductionWarning(1)).toBe(false);
  });
});

describe("consent text (BR3.1, AC1.2.5)", () => {
  it("is exactly the approved text, with the organizer's name", () => {
    expect(consentText("Casa")).toBe(
      "Para dividir os gastos da Casa pela renda, a Divisão usa a renda que você informa no seu " +
        "perfil. Você escolhe se os outros membros veem o valor ou só a proporção.",
    );
  });
});
