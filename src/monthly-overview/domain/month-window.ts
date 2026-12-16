// MonthlyOverview domain: the months of the overview (BR19.2, BR19.5, BR19.6) and of the export
// (NFR10.12). Months are "YYYY-MM" civil months of America/Sao_Paulo.
import { addMonths, isMonthRef, monthDistance, monthOf } from "@/shared-kernel/month-ref";

/** BR19.5: the chosen month and the 5 before it. */
export const WINDOW_MONTHS = 6;

/** NFR10.12: the export reads at most 60 months at a time, below the port's limit of 120. */
export const EXPORT_WINDOW_MONTHS = 60;

/** The expenses of a month (intent 261206, U1: organizers hold only expenses). */
export interface MonthlyTotals {
  month: string;
  expenseCents: number;
}

/** The first and the last month of the 6-month window that ends at `month`. */
export function sixMonthWindow(month: string): { from: string; to: string } {
  return { from: addMonths(month, -(WINDOW_MONTHS - 1)), to: month };
}

/**
 * BR19.5, AC3.3.2: the months of the window with any transaction, oldest first; months without
 * one leave the chart and the table.
 */
export function monthlyPoints(totals: readonly MonthlyTotals[]): MonthlyTotals[] {
  return totals.filter((t) => t.expenseCents > 0).sort((a, b) => a.month.localeCompare(b.month));
}

/**
 * BR19.6: the month of the address ("?mes=YYYY-MM"). A missing or malformed month, or one after
 * the current month of São Paulo, falls back to the current month. Still the rule of the Divisão
 * and of every screen other than the Início and the Resumo (intent 261209, FR3.3).
 */
export function resolveMonth(requested: unknown, now: Date): string {
  const current = monthOf(now);
  if (!isMonthRef(requested)) return current;
  return monthDistance(requested, current) >= 0 ? requested : current;
}

/**
 * Intent 261209 (FR3.1): the last month ">" reaches in the Início and the Resumo, the later of the
 * month after the current one and the last month with a transaction or an installment of the
 * organizer (`LedgerPortV2.getTransactionMonthRange`). A last month in the past, or none, never
 * pulls the limit before the month after the current one.
 */
export function futureLimit(current: string, lastTransactionMonth: string | null): string {
  const next = addMonths(current, 1);
  if (!isMonthRef(lastTransactionMonth)) return next;
  return monthDistance(next, lastTransactionMonth) > 0 ? lastTransactionMonth : next;
}

/**
 * Intent 261209 (FR3.2): the month of the address of the Início and the Resumo. A valid month up
 * to `limit` (see futureLimit) opens; a missing or malformed month, or one after `limit`, falls
 * back to the current month of São Paulo.
 */
export function resolveMonthUpTo(requested: unknown, now: Date, limit: string): string {
  const current = monthOf(now);
  if (!isMonthRef(requested)) return current;
  return monthDistance(requested, limit) >= 0 ? requested : current;
}

/** "<": always one month back. */
export function previousMonth(month: string): string {
  return addMonths(month, -1);
}

/**
 * ">": one month ahead, or null at `current`, the limit (the arrow is disabled). Since intent
 * 261209 (FR3.1) the Início and the Resumo pass their `futureLimit` as the limit.
 */
export function nextMonth(month: string, current: string): string | null {
  return monthDistance(month, current) > 0 ? addMonths(month, 1) : null;
}

/** NFR10.12: the windows of at most 60 months from `first` to `last`, both included. */
export function exportWindows(
  first: string,
  last: string,
  size: number = EXPORT_WINDOW_MONTHS,
): { from: string; to: string }[] {
  if (!Number.isInteger(size) || size < 1) throw new RangeError("Invalid window size");
  const windows: { from: string; to: string }[] = [];
  for (let from = first; monthDistance(from, last) >= 0; from = addMonths(from, size)) {
    const end = addMonths(from, size - 1);
    windows.push({ from, to: monthDistance(end, last) >= 0 ? end : last });
  }
  return windows;
}
