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

/**
 * IncomeSourceAdjustment (U2 entities.md): the amount of a source in one single month instead of
 * its default; zero is valid (BR1.1). One per source and month (BR1.3).
 */
export interface IncomeSourceAdjustment {
  sourceId: string;
  month: MonthRef;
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
  /** U2: the adjustment of the month; null without one; 0 is a valid adjustment. */
  adjustedCents: number | null;
  /** U2 (BR1.5): adjustedCents ?? defaultCents. */
  effectiveCents: number;
}

/** BR1.5 (U2): the value of a source in a month is its adjustment when there is one. */
export function effectiveCents(defaultCents: number, adjustedCents: number | null): number {
  return adjustedCents ?? defaultCents;
}

/**
 * BR1.9 of U1 with BR1.5 of U2: the income of the person in a month is the sum of the value of
 * each source in force (the adjustment of the month, else the default in force); without a source
 * in force it is zero and the list is empty. An adjustment of a source not in force does not
 * count (BR1.5). Integer sums only (NFR3.1). `totalCents` is the splitIncomeCents of contract 1:
 * the one-off incomes never enter it (BR2.6).
 */
export function monthIncome(
  sources: readonly IncomeSource[],
  amounts: readonly IncomeSourceAmount[],
  month: MonthRef,
  adjustments: readonly IncomeSourceAdjustment[] = [],
): { lines: MonthIncomeLine[]; totalCents: number } {
  const lines: MonthIncomeLine[] = [];
  let totalCents = 0;
  for (const source of sources) {
    const defaultCents = amountInForce(source, amounts, month);
    if (defaultCents === null) continue;
    const adjustment = adjustments.find((a) => a.sourceId === source.sourceId && a.month === month);
    const adjustedCents = adjustment?.amountCents ?? null;
    const cents = effectiveCents(defaultCents, adjustedCents);
    lines.push({
      sourceId: source.sourceId,
      name: source.name,
      defaultCents,
      adjustedCents,
      effectiveCents: cents,
    });
    totalCents += cents;
  }
  return { lines, totalCents };
}

/**
 * BR2.6 (U2): the totals of the month. `splitIncomeCents` is what counts in the Divisão (the
 * sources with their adjustments); `totalIncomeCents` adds the one-off incomes and counts in the
 * balance.
 */
export function monthTotals(
  lines: readonly { effectiveCents: number }[],
  oneOffs: readonly { amountCents: number }[],
): { splitIncomeCents: number; totalIncomeCents: number } {
  let splitIncomeCents = 0;
  for (const line of lines) splitIncomeCents += line.effectiveCents;
  let totalIncomeCents = splitIncomeCents;
  for (const oneOff of oneOffs) totalIncomeCents += oneOff.amountCents;
  return { splitIncomeCents, totalIncomeCents };
}

// --- U2: the month adjustments (BR1.1–BR1.9) ----------------------------------------------------

/** BR1.1: R$ 0,00 to R$ 9.999.999,99; zero is valid. */
export const MIN_ADJUSTMENT_CENTS = 0;
export const MAX_ADJUSTMENT_CENTS = 999_999_999;
/** The lines of one save of R4: at most the open sources of the month plus the ended ones in it. */
export const MAX_MONTH_CHANGES = 100;

/** Stable reasons of the VALIDATION errors of an adjustment; the screens map them to pt-BR. */
export const ADJUSTMENT_REASONS = {
  amount: "adjustment.amount",
  month: "adjustment.month",
  source: "adjustment.source",
  lines: "adjustment.lines",
} as const;

/** One line of the save of R4: an amount adjusts the month; null goes back to the default. */
export interface MonthIncomeChange {
  sourceId: string;
  amountCents: number | null;
}

/** BR1.1: an integer number of cents from 0 to 999.999.999. */
export function validateAdjustmentAmount(raw: unknown): Result<number> {
  if (
    typeof raw !== "number" ||
    !Number.isSafeInteger(raw) ||
    raw < MIN_ADJUSTMENT_CENTS ||
    raw > MAX_ADJUSTMENT_CENTS
  ) {
    return validation("amountCents", ADJUSTMENT_REASONS.amount);
  }
  return ok(raw);
}

/**
 * BR1.1 and BR1.2: the amount, then the month — one in which the source counts (from its start to
 * its end) and not after the current month of São Paulo.
 */
export function validateAdjustment(
  source: IncomeSource,
  month: unknown,
  amountCents: unknown,
  currentMonth: MonthRef,
): Result<{ month: MonthRef; amountCents: number }> {
  const amount = validateAdjustmentAmount(amountCents);
  if (!amount.ok) return validation("amountCents", ADJUSTMENT_REASONS.amount);
  if (!isMonthRef(month) || month > currentMonth || !isInForce(source, month)) {
    return validation("month", ADJUSTMENT_REASONS.month);
  }
  return ok({ month, amountCents: amount.value });
}

/** The field of a line of the save, so the screen shows the failure next to it (BR1.8). */
function lineField(index: number): string {
  return `lines.${index}`;
}

function lineFailure<T>(code: "VALIDATION" | "NOT_FOUND", reason: string, index: number) {
  return fail<T>(code, reason, [{ field: lineField(index), reason }]);
}

/** The index of the line a failure of the save names (BR1.8); null when it names none. */
export function failedLine(error: { fields?: { field: string }[] }): number | null {
  const field = error.fields?.[0]?.field ?? "";
  const match = /^lines\.(\d+)$/.exec(field);
  return match ? Number(match[1]) : null;
}

/**
 * BR1.8, first part, before any read or lock: the month is well formed (BR1.4) and every line has
 * a source id and an amount of BR1.1 or null; a source repeated in the save is refused. The first
 * invalid line answers, with its index.
 */
export function validateMonthChanges(
  month: unknown,
  lines: readonly { sourceId: unknown; amountCents: unknown }[],
): Result<{ month: MonthRef; lines: MonthIncomeChange[] }> {
  if (!isMonthRef(month) || month < FIRST_START_MONTH) {
    return validation("month", ADJUSTMENT_REASONS.month);
  }
  if (lines.length > MAX_MONTH_CHANGES) return validation("lines", ADJUSTMENT_REASONS.lines);
  const seen = new Set<string>();
  const valid: MonthIncomeChange[] = [];
  for (const [index, line] of lines.entries()) {
    if (typeof line.sourceId !== "string" || seen.has(line.sourceId)) {
      return lineFailure("VALIDATION", ADJUSTMENT_REASONS.source, index);
    }
    seen.add(line.sourceId);
    if (line.amountCents === null) {
      valid.push({ sourceId: line.sourceId, amountCents: null });
      continue;
    }
    const amount = validateAdjustmentAmount(line.amountCents);
    if (!amount.ok) return lineFailure("VALIDATION", ADJUSTMENT_REASONS.amount, index);
    valid.push({ sourceId: line.sourceId, amountCents: amount.value });
  }
  return ok({ month, lines: valid });
}

/** What the save writes: the adjustments (BR1.3) and the sources going back to the default (BR1.4). */
export interface MonthSavePlan {
  upserts: { sourceId: string; amountCents: number }[];
  clears: string[];
}

/**
 * BR1.8, second part, with the person's sources read under her lock: a source that is not hers is
 * NOT_FOUND; an amount needs a month in which the source counts, up to the current month (BR1.2);
 * an amount equal to the default in force goes back to the default (BR1.9); null goes back to the
 * default in any well-formed month (BR1.4). The first failure answers, with its line.
 */
export function planMonthSave(
  month: MonthRef,
  lines: readonly MonthIncomeChange[],
  found: ReadonlyMap<string, { source: IncomeSource; defaultCents: number | null }>,
  currentMonth: MonthRef,
): Result<MonthSavePlan> {
  const plan: MonthSavePlan = { upserts: [], clears: [] };
  for (const [index, line] of lines.entries()) {
    const mine = found.get(line.sourceId);
    if (!mine) return lineFailure("NOT_FOUND", INCOME_SOURCE_REASONS.notFound, index);
    if (line.amountCents === null) {
      plan.clears.push(line.sourceId);
      continue;
    }
    const valid = validateAdjustment(mine.source, month, line.amountCents, currentMonth);
    if (!valid.ok || mine.defaultCents === null) {
      return lineFailure("VALIDATION", ADJUSTMENT_REASONS.month, index);
    }
    if (line.amountCents === mine.defaultCents) plan.clears.push(line.sourceId);
    else plan.upserts.push({ sourceId: line.sourceId, amountCents: line.amountCents });
  }
  return ok(plan);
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
