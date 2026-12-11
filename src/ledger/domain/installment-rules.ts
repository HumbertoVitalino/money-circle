// Ledger domain: installment purchases (BR17.1–BR17.4). The same month and amount rules run in
// the database (app.write_installments), which writes the installments; this copy feeds the
// preview, and a test checks both give the same result (security-design.md).
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { formatBRL } from "@/shared-kernel/format-brl";
import { MAX_TRANSACTION_CENTS, splitCents } from "@/shared-kernel/money";
import {
  addMonths,
  type CivilDate,
  dateInMonth,
  dayOfDate,
  effectiveDay,
  monthOfDate,
  type MonthRef,
} from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";

export const MIN_INSTALLMENTS = 2;
export const MAX_INSTALLMENTS = 24;

/**
 * BR17.1: only an expense, 2 to 24 installments of at least 1 cent each, never combined with
 * "Repetir todo mês". The card is checked by the use case (an active card of the person). Since
 * intent 261206 (U1, BR4.1) any kind other than an expense is refused with VALIDATION.
 */
export function validateInstallments(input: {
  kind: string;
  totalAmountCents: number;
  installmentCount: number;
  recurring?: boolean;
}): Result<{ totalAmountCents: number; installmentCount: number }> {
  if (input.kind !== "expense") return validation("installments", "installments.expenseOnly");
  if (input.recurring) return validation("installments", "installments.notRecurring");
  const { totalAmountCents: total, installmentCount: count } = input;
  if (!Number.isInteger(count) || count < MIN_INSTALLMENTS || count > MAX_INSTALLMENTS) {
    return validation("installmentCount", "installments.count");
  }
  if (!Number.isSafeInteger(total) || total > MAX_TRANSACTION_CENTS) {
    return validation("amountCents", "amount.max");
  }
  if (total < count) return validation("amountCents", "installments.tooSmall");
  return ok({ totalAmountCents: total, installmentCount: count });
}

/**
 * Intent 261209 (FR4.2, FR4.3, NFR5): the total of a purchase typed by the value of each
 * installment, `installmentCents × installmentCount`, in integer cents only. The server and the
 * database keep receiving the total, so the existing checks of validateInstallments still apply to
 * it; here a total over R$ 9.999.999,99 is refused with `amount.max`, a count outside 2 to 24 with
 * `installments.count`, and an installment that is not a whole number of cents of at least 1 with
 * `amount.invalid` or `amount.zero`.
 */
export function totalFromInstallment(
  installmentCents: number,
  installmentCount: number,
): Result<number> {
  if (
    !Number.isInteger(installmentCount) ||
    installmentCount < MIN_INSTALLMENTS ||
    installmentCount > MAX_INSTALLMENTS
  ) {
    return validation("installmentCount", "installments.count");
  }
  if (!Number.isSafeInteger(installmentCents)) return validation("amountCents", "amount.invalid");
  if (installmentCents < 1) return validation("amountCents", "amount.zero");
  const total = installmentCents * installmentCount;
  if (!Number.isSafeInteger(total) || total > MAX_TRANSACTION_CENTS) {
    return validation("amountCents", "amount.max");
  }
  return ok(total);
}

/**
 * BR17.2: the first installment is in the purchase's month when its day is up to the effective
 * closing day of that month (the closing day, or the month's last day); otherwise in the next.
 */
export function firstInstallmentMonth(purchasedOn: CivilDate, closingDay: number): MonthRef {
  const month = monthOfDate(purchasedOn);
  return dayOfDate(purchasedOn) <= effectiveDay(month, closingDay) ? month : addMonths(month, 1);
}

export interface ScheduledInstallment {
  number: number;
  month: MonthRef;
  occurredOn: CivilDate;
  amountCents: number;
}

/**
 * BR17.2, BR17.3: one installment a month from the first, each on the purchase day of its month
 * (or the last day of shorter months), worth the total split exactly in integer cents.
 */
export function installmentSchedule(input: {
  purchasedOn: CivilDate;
  closingDay: number;
  totalAmountCents: number;
  installmentCount: number;
}): ScheduledInstallment[] {
  const first = firstInstallmentMonth(input.purchasedOn, input.closingDay);
  const day = dayOfDate(input.purchasedOn);
  return splitCents(input.totalAmountCents, input.installmentCount).map((amountCents, index) => {
    const month = addMonths(first, index);
    return { number: index + 1, month, occurredOn: dateInMonth(month, day), amountCents };
  });
}

const SHORT_MONTHS = [
  "jan",
  "fev",
  "mar",
  "abr",
  "mai",
  "jun",
  "jul",
  "ago",
  "set",
  "out",
  "nov",
  "dez",
];

/** "nov/2026" for "2026-11". */
export function shortMonth(month: MonthRef): string {
  return `${SHORT_MONTHS[Number(month.slice(5, 7)) - 1]}/${month.slice(0, 4)}`;
}

/**
 * BR17.4: "10 parcelas de R$ 150,00, de nov/2026 a ago/2027"; when the last one differs,
 * "3 parcelas de R$ 33,33 (a última R$ 33,34), de nov/2026 a jan/2027".
 */
export function installmentPreview(schedule: readonly ScheduledInstallment[]): string {
  const first = schedule[0];
  const last = schedule.at(-1);
  if (!first || !last) return "";
  const lastDiffers = last.amountCents !== first.amountCents;
  const amounts = lastDiffers
    ? `${formatBRL(first.amountCents)} (a última ${formatBRL(last.amountCents)})`
    : formatBRL(first.amountCents);
  return `${schedule.length} parcelas de ${amounts}, de ${shortMonth(first.month)} a ${shortMonth(last.month)}`;
}
