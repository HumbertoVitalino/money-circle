// PersonalBalance domain (intent 261206, U4): the starting wealth (BR1.1 to BR1.3). Pure
// functions returning Result; the database checks the same range and fixes the start month.
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isMonthRef, type MonthRef, monthDistance, monthOf } from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";

/** R$ 99.999.999,99 (BR1.1; the check `starting_wealth_amount_range`). */
export const MAX_STARTING_WEALTH_CENTS = 9_999_999_999;

/** BR1.1: an integer number of cents from zero to the maximum; zero is accepted. */
export function validateStartingWealth(amountCents: unknown): Result<number> {
  if (typeof amountCents !== "number" || !Number.isSafeInteger(amountCents)) {
    return validation("amountCents", "startingWealth.invalid");
  }
  if (amountCents < 0) return validation("amountCents", "startingWealth.negative");
  if (amountCents > MAX_STARTING_WEALTH_CENTS) {
    return validation("amountCents", "startingWealth.tooLarge");
  }
  return ok(amountCents);
}

/** BR1.2: the start month is the current one on the first write and never changes after it. */
export function startMonthFor(existing: { startMonth: MonthRef } | null, now: Date): MonthRef {
  return existing?.startMonth ?? monthOf(now);
}

/**
 * BR1.3 and contract 5: the month asked for the balance. A malformed or future month is
 * `month.invalid`; one before the start month is `month.beforeStart`.
 */
export function checkBalanceMonth(
  month: unknown,
  startMonth: MonthRef,
  now: Date,
): Result<MonthRef> {
  if (!isMonthRef(month) || monthDistance(monthOf(now), month) > 0) {
    return validation("month", "month.invalid");
  }
  if (monthDistance(startMonth, month) < 0) return validation("month", "month.beforeStart");
  return ok(month);
}
