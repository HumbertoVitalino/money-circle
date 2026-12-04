// IncomeSplit domain: the income of a month and the member's preference (BR20.3–BR20.6). Pure
// functions: the use cases apply what they decide inside one person transaction. Amounts are
// integer cents, never floating point (NFR5.4).
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { MAX_TRANSACTION_CENTS } from "@/shared-kernel/money";
import { addMonths, isMonthRef, type MonthRef } from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";

/** BR20.3: R$ 0,01 to R$ 9.999.999,99, as a transaction. */
export const MAX_INCOME_CENTS = MAX_TRANSACTION_CENTS;

/** BR20.5: "só a proporção" (the default) or "o valor". */
export type IncomeVisibility = "proportion" | "amount";

export const DEFAULT_VISIBILITY: IncomeVisibility = "proportion";

/** BR20.3, FR8.8: greater than zero, in integer cents, up to the largest amount. */
export function validateIncomeAmount(amountCents: unknown): Result<number> {
  if (typeof amountCents !== "number" || !Number.isSafeInteger(amountCents)) {
    return validation("amountCents", "income.invalid");
  }
  if (amountCents < 1) return validation("amountCents", "income.zero");
  if (amountCents > MAX_INCOME_CENTS) return validation("amountCents", "income.max");
  return ok(amountCents);
}

/** BR20.3: any month up to the current one of São Paulo, never a future one. */
export function validateIncomeMonth(month: unknown, currentMonth: MonthRef): Result<MonthRef> {
  if (!isMonthRef(month)) return validation("month", "month.invalid");
  if (month > currentMonth) return validation("month", "income.futureMonth");
  return ok(month);
}

export function validateVisibility(value: unknown): Result<IncomeVisibility> {
  return value === "proportion" || value === "amount"
    ? ok(value)
    : validation("visibility", "income.visibility");
}

/**
 * BR20.4, FR8.2: the value the dialog opens with. The month's own income when it exists;
 * otherwise the income of the month right before, to confirm or change; otherwise empty.
 */
export function suggestIncome(input: { current: number | null; previous: number | null }): {
  amountCents: number | null;
  suggested: boolean;
} {
  if (input.current !== null) return { amountCents: input.current, suggested: false };
  if (input.previous !== null) return { amountCents: input.previous, suggested: true };
  return { amountCents: null, suggested: false };
}

/** The month whose income is suggested (BR20.4). */
export function previousMonth(month: MonthRef): MonthRef {
  return addMonths(month, -1);
}

/**
 * BR20.5, FR8.3: with exactly 2 active members, the dialog warns that the other one can compute
 * the income from the proportion. With 3 or more, only the sum of the others' incomes can be
 * deduced (plan adjustment 4), and the dialog does not warn.
 */
export function showsDeductionWarning(activeMemberCount: number): boolean {
  return activeMemberCount === 2;
}

export const DEDUCTION_WARNING =
  "Com 2 pessoas, a outra pode calcular sua renda a partir da proporção.";

export const CONSENT_TEXT =
  "Concordo em usar minha renda só para calcular a divisão deste organizador";

/**
 * BR20.6, NFR7.15 (Q3): the first income in an organizer needs the consent; once it is recorded,
 * the next incomes do not ask again.
 */
export function checkConsent(input: {
  hasConsent: boolean;
  acceptsNow: boolean;
}): Result<{ recordConsent: boolean }> {
  if (input.hasConsent) return ok({ recordConsent: false });
  if (input.acceptsNow) return ok({ recordConsent: true });
  return validation("consent", "income.consentRequired");
}
