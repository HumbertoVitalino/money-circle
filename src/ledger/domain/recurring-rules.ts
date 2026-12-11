// Ledger domain: recurring series (BR15.1, BR15.3–BR15.5, BR15.7). Pure functions: the use cases
// apply what they decide inside one transaction (NFR9.18).
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { type CivilDate, dayOfDate, monthOfDate, type MonthRef } from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";

/** The scope asked when editing or deleting an occurrence (T6). */
export type OccurrenceScope = "only" | "forward";

export interface SeriesFacts {
  startMonth: MonthRef;
  endMonth: MonthRef | null;
}

/**
 * BR15.1: the series starts in the recorded transaction itself: its day of the month, and its
 * month as the start and as the last written month (that transaction is the first occurrence).
 */
export function seriesStartOf(occurredOn: CivilDate): { dayOfMonth: number; startMonth: MonthRef } {
  return { dayOfMonth: dayOfDate(occurredOn), startMonth: monthOfDate(occurredOn) };
}

/** F5: a series is listed while it has no end, or ends after the current month. */
export function isActiveSeries(series: SeriesFacts, currentMonth: MonthRef): boolean {
  return series.endMonth === null || series.endMonth > currentMonth;
}

export type EndPlan =
  { action: "delete-all" } | { action: "end"; month: MonthRef } | { action: "nothing" };

/**
 * BR15.5: ending from a month records it as the end and removes that month's and the later
 * occurrences; the earlier ones stay. From the start month on, the series and every occurrence
 * are deleted. A series that already ends before that month has nothing to change.
 */
export function planEnd(series: SeriesFacts, fromMonth: MonthRef): EndPlan {
  if (fromMonth <= series.startMonth) return { action: "delete-all" };
  if (series.endMonth !== null && fromMonth >= series.endMonth) return { action: "nothing" };
  return { action: "end", month: fromMonth };
}

/** BR15.7: deleting an occurrence "só este mês" deletes it alone; "este e os próximos", BR15.5. */
export function planOccurrenceDelete(
  series: SeriesFacts,
  occurrenceMonth: MonthRef,
  scope: OccurrenceScope,
): { action: "delete-occurrence" } | EndPlan {
  return scope === "only" ? { action: "delete-occurrence" } : planEnd(series, occurrenceMonth);
}

export interface ForwardValues {
  amountCents: number;
  categoryId: string;
  description: string | null;
  occurredOn: CivilDate;
}

/**
 * BR15.4: "este e os próximos" gives the series, from the occurrence's month on, the new values
 * and the day of the edited date; the earlier months do not change. The author, the end and
 * the last written month of the series stay (see the stage diary for why the series itself
 * carries the change).
 */
export function planForward(
  series: SeriesFacts,
  occurrenceMonth: MonthRef,
  values: ForwardValues,
): Result<{
  fromMonth: MonthRef;
  series: {
    amountCents: number;
    categoryId: string;
    description: string | null;
    dayOfMonth: number;
  };
}> {
  if (occurrenceMonth < series.startMonth) return validation("occurrence", "series.monthBefore");
  return ok({
    fromMonth: occurrenceMonth,
    series: {
      amountCents: values.amountCents,
      categoryId: values.categoryId,
      description: values.description,
      dayOfMonth: dayOfDate(values.occurredOn),
    },
  });
}

/** F5 (T11): "Encerrar a partir de…" offers the months after the start. */
export function validateEndMonth(series: SeriesFacts, month: MonthRef): Result<MonthRef> {
  if (month < series.startMonth) return validation("month", "series.endBeforeStart");
  return ok(month);
}
