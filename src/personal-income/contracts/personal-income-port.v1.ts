// personal-income/contracts/personal-income-port.v1.ts — owner: PersonalIncome (contract 1,
// intent 261206). The sources of the person's own income. The port never answers another
// person's income (ADR-016). U1 offers the sources, the history of the default amount, the end,
// the deletion (Q2 of the functional design) and getMonthIncome with the sources only; U2 adds
// the adjustments and the one-off incomes as additive changes (saveMonthIncome, adjustMonth,
// clearAdjustment, addOneOff, removeOneOff) and getMonthIncome with both.
// Failures: NOT_FOUND for a source or a one-off income that is not the person's; VALIDATION for
// an amount outside 1..999.999.999 cents (0..999.999.999 in an adjustment), an empty name or an
// invalid month; in saveMonthIncome the failure names its line. An adjustment of a month frozen
// in a split is accepted, and the frozen split does not change (U2, Q1; BR1.6): no CONFLICT.
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export type IncomeSourceId = string; // UUID

export interface IncomeSourceV1 {
  sourceId: IncomeSourceId;
  name: string; // 1..60 chars
  startMonth: MonthRef;
  endMonth: MonthRef | null; // last month it counts; null = open
  currentDefaultCents: number; // integer cents, 1..999_999_999
}

export interface MonthIncomeLineV1 {
  sourceId: IncomeSourceId;
  name: string;
  defaultCents: number; // value in force for the month
  adjustedCents: number | null; // U2; null = no adjustment; 0 is a valid adjustment
  effectiveCents: number; // adjustedCents ?? defaultCents
}

export interface OneOffIncomeV1 {
  oneOffId: string;
  receivedOn: string; // "YYYY-MM-DD"
  amountCents: number; // integer cents, > 0
  description: string; // 1..140 chars
}

export interface MonthIncomeV1 {
  month: MonthRef;
  sources: MonthIncomeLineV1[];
  oneOffs: OneOffIncomeV1[]; // U2; [] in U1
  splitIncomeCents: number; // sum of effectiveCents: what counts in the Divisão (FR5.1)
  totalIncomeCents: number; // splitIncomeCents + one-offs: what counts in the balance (FR1.6)
}

/** U2. One line of the save of R4: an amount adjusts the month; null goes back to the default. */
export interface MonthIncomeChangeV1 {
  sourceId: IncomeSourceId;
  amountCents: number | null; // integer cents, 0..999_999_999, or null
}

export interface NewOneOffIncomeV1 {
  receivedOn: string; // "YYYY-MM-DD", 2000-01-01..today
  amountCents: number; // integer cents, 1..999_999_999
  description: string; // 1..140 chars once trimmed
  idempotencyKey: string; // generated once per opening of R5; the same key answers the same row
}

export interface PersonalIncomePortV1 {
  /** U1. Only the caller's sources, open and ended. */
  listMySources(): Promise<Result<IncomeSourceV1[]>>;
  /** U1. VALIDATION when the amount is out of range or the start month is invalid. */
  createSource(input: {
    name: string;
    defaultCents: number;
    startMonth: MonthRef;
  }): Promise<Result<IncomeSourceV1>>;
  /** U1. The new default applies from the current month on; earlier months keep their history (FR1.4). */
  changeSourceDefault(
    sourceId: IncomeSourceId,
    defaultCents: number,
  ): Promise<Result<IncomeSourceV1>>;
  /** U1. Counts until the month before `fromMonth` (FR1.5). */
  endSource(sourceId: IncomeSourceId, fromMonth: MonthRef): Promise<Result<void>>;
  /** U1 (Q2 of the functional design, additive). The source leaves every month (BR1.8). */
  deleteSource(sourceId: IncomeSourceId): Promise<Result<void>>;
  /** U1 (sources only), U2 (adjustments and one-offs). Only the caller's income. */
  getMonthIncome(month: MonthRef): Promise<Result<MonthIncomeV1>>;
  /** U1, U2 (one-off incomes added). One entry per month in [from, to], for the balance (U4). */
  getMonthlyIncomeTotals(
    from: MonthRef,
    to: MonthRef,
  ): Promise<Result<{ month: MonthRef; totalIncomeCents: number }[]>>;
  /**
   * U2. The lines changed in R4, all or nothing, with the person's lock taken once (BR1.7, BR1.8).
   * A failure names its line in `fields[0].field` as "lines.<index>".
   */
  saveMonthIncome(month: MonthRef, lines: MonthIncomeChangeV1[]): Promise<Result<void>>;
  /** U2. One line of saveMonthIncome; a frozen month is accepted (FR5.6, BR1.6). */
  adjustMonth(
    sourceId: IncomeSourceId,
    month: MonthRef,
    amountCents: number,
  ): Promise<Result<void>>;
  /** U2. Back to the default (FR1.3, BR1.4); without an adjustment it is a success. */
  clearAdjustment(sourceId: IncomeSourceId, month: MonthRef): Promise<Result<void>>;
  /** U2. The same idempotencyKey answers the one-off income already written (BR2.4). */
  addOneOff(input: NewOneOffIncomeV1): Promise<Result<OneOffIncomeV1>>;
  /** U2. Never edited: deleted and added again (BR2.5). */
  removeOneOff(oneOffId: string): Promise<Result<void>>;
}
