// IncomeSplit domain: the consent and the member's preference (BR3.1, BR3.2 of intent 261206,
// U1). Since that intent the income belongs to the person's profile (PersonalIncome, ADR-016):
// the Divisão no longer records an income per membership, it only asks for the consent to use the
// profile income in each organizer, and who sees its value. Pure functions.
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok, validation } from "@/shared-kernel/result";

/** BR3.1: "só a proporção" (the default, given with the consent) or "o valor". */
export type IncomeVisibility = "proportion" | "amount";

export const DEFAULT_VISIBILITY: IncomeVisibility = "proportion";

export function validateVisibility(value: unknown): Result<IncomeVisibility> {
  return value === "proportion" || value === "amount"
    ? ok(value)
    : validation("visibility", "income.visibility");
}

/**
 * F8: with exactly 2 active members the other one can compute the income from the proportion,
 * and the visibility choice warns about it. With 3 or more only the sum of the others' incomes
 * can be deduced, and it does not warn.
 */
export function showsDeductionWarning(activeMemberCount: number): boolean {
  return activeMemberCount === 2;
}

export const DEDUCTION_WARNING =
  "Com 2 pessoas, a outra pode calcular sua renda a partir da proporção.";

/** BR3.1, AC1.2.5: the consent request, exactly this text, with the organizer's name. */
export function consentText(organizerName: string): string {
  return (
    `Para dividir os gastos da ${organizerName} pela renda, a Divisão usa a renda que você ` +
    "informa no seu perfil. Você escolhe se os outros membros veem o valor ou só a proporção."
  );
}
