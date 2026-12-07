// PersonalIncome domain (intent 261206, U1; ADR-016): the income sources of the person and their
// default amounts by month (BR1.1–BR1.9). Pure functions that answer `Result`; amounts are
// integer cents (NFR3.1) and months are "YYYY-MM" civil months of São Paulo.
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { addMonths, isMonthRef, type MonthRef } from "@/shared-kernel/month-ref";
import { fail, ok, validation } from "@/shared-kernel/result";

/** BR1.1 */
export const MAX_SOURCE_NAME_LENGTH = 60;
/** BR1.2: R$ 0,01 to R$ 9.999.999,99. */
export const MIN_SOURCE_AMOUNT_CENTS = 1;
export const MAX_SOURCE_AMOUNT_CENTS = 999_999_999;
/** BR1.3 */
export const FIRST_START_MONTH: MonthRef = "2000-01";
/** BR1.4 */
export const MAX_OPEN_SOURCES = 20;

/** Stable reasons of the VALIDATION errors; the screens map them to pt-BR texts. */
export const INCOME_SOURCE_REASONS = {
  name: "incomeSource.name",
  amount: "incomeSource.amount",
  startMonth: "incomeSource.startMonth",
  limit: "incomeSource.limit",
  endMonth: "incomeSource.endMonth",
  ended: "incomeSource.ended",
  notFound: "incomeSource.not_found",
} as const;

/** IncomeSource (entities.md). `endMonth` is the last month it counts; null while open. */
export interface IncomeSource {
  sourceId: string;
  name: string;
  startMonth: MonthRef;
  endMonth: MonthRef | null;
}

/** IncomeSourceAmount (entities.md): the default amount of a source from a month on. */
export interface IncomeSourceAmount {
  sourceId: string;
  fromMonth: MonthRef;
  amountCents: number;
}

/** BR1.1: 1 to 60 characters once trimmed; not unique. */
export function validateSourceName(raw: unknown): Result<string> {
  if (typeof raw !== "string") return validation("name", INCOME_SOURCE_REASONS.name);
  const name = raw.trim();
  if (name.length < 1 || [...name].length > MAX_SOURCE_NAME_LENGTH) {
    return validation("name", INCOME_SOURCE_REASONS.name);
  }
  return ok(name);
}

/** BR1.2: an integer number of cents from 1 to 999.999.999. */
export function validateSourceAmount(raw: unknown): Result<number> {
  if (
    typeof raw !== "number" ||
    !Number.isSafeInteger(raw) ||
    raw < MIN_SOURCE_AMOUNT_CENTS ||
    raw > MAX_SOURCE_AMOUNT_CENTS
  ) {
    return validation("amountCents", INCOME_SOURCE_REASONS.amount);
  }
  return ok(raw);
}

/** BR1.3: from 2000-01 to the current month; the default is the current month. */
export function validateStartMonth(raw: unknown, currentMonth: MonthRef): Result<MonthRef> {
  const month = raw === undefined || raw === null || raw === "" ? currentMonth : raw;
  if (!isMonthRef(month) || month < FIRST_START_MONTH || month > currentMonth) {
    return validation("startMonth", INCOME_SOURCE_REASONS.startMonth);
  }
  return ok(month);
}

/** Whether the source counts in `month` (BR1.5). */
export function isInForce(source: IncomeSource, month: MonthRef): boolean {
  return source.startMonth <= month && (source.endMonth === null || month <= source.endMonth);
}

/** BR1.4: open sources are those without an end, or ending in the current month or later. */
export function isOpen(source: IncomeSource, currentMonth: MonthRef): boolean {
  return source.endMonth === null || source.endMonth >= currentMonth;
}

/** BR1.4: the 21st open source is refused. */
export function checkSourceLimit(openCount: number): Result<void> {
  if (openCount >= MAX_OPEN_SOURCES) {
    return validation("sources", INCOME_SOURCE_REASONS.limit);
  }
  return ok(undefined);
}

/**
 * BR1.5: the default amount of a source in `month` — the row with the largest `fromMonth` not
 * after it — when the source is in force; null otherwise. A row after the end does not count.
 */
export function amountInForce(
  source: IncomeSource,
  amounts: readonly IncomeSourceAmount[],
  month: MonthRef,
): number | null {
  if (!isInForce(source, month)) return null;
  let found: IncomeSourceAmount | null = null;
  for (const row of amounts) {
    if (row.sourceId !== source.sourceId || row.fromMonth > month) continue;
    if (found === null || row.fromMonth > found.fromMonth) found = row;
  }
  return found?.amountCents ?? null;
}

export interface MonthIncomeLine {
  sourceId: string;
  name: string;
  defaultCents: number;
}

/**
 * BR1.9: the income of the person in a month is the sum of the amounts in force of her sources;
 * without a source in force it is zero and the list is empty. Integer sums only (NFR3.1).
 */
export function monthIncome(
  sources: readonly IncomeSource[],
  amounts: readonly IncomeSourceAmount[],
  month: MonthRef,
): { lines: MonthIncomeLine[]; totalCents: number } {
  const lines: MonthIncomeLine[] = [];
  let totalCents = 0;
  for (const source of sources) {
    const cents = amountInForce(source, amounts, month);
    if (cents === null) continue;
    lines.push({ sourceId: source.sourceId, name: source.name, defaultCents: cents });
    totalCents += cents;
  }
  return { lines, totalCents };
}

/**
 * BR1.6: changing the default amount is valid while the source counts in the current month or
 * later; a source already ended before the current month is refused.
 */
export function checkChangeable(source: IncomeSource, currentMonth: MonthRef): Result<void> {
  if (source.endMonth !== null && source.endMonth < currentMonth) {
    return validation("amountCents", INCOME_SOURCE_REASONS.ended);
  }
  return ok(undefined);
}

/**
 * BR1.7: ending "a partir de" a month keeps the source until the month before it. The month must
 * come after the start (otherwise the source never counted: the way is to delete it). Past or
 * future months are accepted, and ending again changes the end.
 */
export function endMonthFor(source: IncomeSource, fromMonth: unknown): Result<MonthRef> {
  if (!isMonthRef(fromMonth) || fromMonth <= source.startMonth) {
    return validation("fromMonth", INCOME_SOURCE_REASONS.endMonth);
  }
  return ok(addMonths(fromMonth, -1));
}

/** NOT_FOUND for a source that is not the person's (BR5.1): the same answer as a missing one. */
export function sourceNotFound<T = never>(): Result<T> {
  return fail("NOT_FOUND", INCOME_SOURCE_REASONS.notFound);
}
