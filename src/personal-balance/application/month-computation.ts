// PersonalBalance application (intent 261206, U4; F5, F6; ADR-012): the computation of one month of
// the caller, read once per request and shared by every block of the panel (NFR1.36).
// 1. The starting wealth first (NFR1.46): it gives the start month.
// 2. Then the three range reads from the start month (or the month itself, without a starting
//    wealth or before its start) to the month, started together by Promise.all, one call each
//    whatever the number of months and organizers (NFR1.32, NFR1.35): the income of each month
//    (contract 1), the caller's share inputs (contract 2) and her share of each split (contract 3).
//    Since U6 a fourth read joins them, the investments and redemptions by month (contract 8,
//    NFR1.58), only when there is a balance to compute.
// 3. The pure domain walks the months once: her part of each organizer (BR3), the balance of
//    every month and the partial marks that carry over (BR4).
// ADR-012 (decided at the B4 gate): with a starting wealth, the stored summary is read right after
// it; the three reads then cover only the months from the first month not stored (the month asked
// is always computed), the walk opens with the last stored closing balance and carries the stored
// partial marks. After the walk, the past months computed are stored; a failure to store is
// reported (onSummarySaveFailed, logged as balance.summary_save_failed) and never changes the
// answer, which is the same as computing from the start.
// A sum outside the safe integer range or sums that do not close are defects: they are thrown as
// BalanceOverflow or BalanceSumMismatch (NFR3.24, NFR3.26), never answered as a rounded or a wrong
// number; the composition logs them as balance.overflow and balance.sum_mismatch (NFR7.19).
import type {
  IncomeSplitPortV1,
  MySplitShareV1,
} from "@/income-split/contracts/income-split-port.v1";
import type {
  ExpenseViewV2,
  LedgerPortV2,
  MonthRef,
  ShareInputV2,
} from "@/ledger/contracts/ledger-port.v2";
import type {
  MonthBalanceV1,
  MonthBreakdownV1,
  MonthExpenseLineV1,
  StartingWealthV1,
} from "@/personal-balance/contracts/personal-balance-port.v1";
import { monthExpenseLines } from "@/personal-balance/domain/expense-lines";
import { computeMonthBalances, type MonthFigures } from "@/personal-balance/domain/month-balance";
import { reconcile } from "@/personal-balance/domain/reconcile";
import {
  myExpensesOf,
  type OrganizerMonthShare,
  organizerShares,
} from "@/personal-balance/domain/share-lines";
import {
  carriedPartial,
  type StoredMonth,
  toStoredMonth,
  usableStoredMonths,
} from "@/personal-balance/domain/summary";
import type { BalanceSummaryRepository } from "@/personal-balance/infrastructure/balance-summary-repository";
import type { StartingWealthRepository } from "@/personal-balance/infrastructure/starting-wealth-repository";
import type { PersonalIncomePortV1 } from "@/personal-income/contracts/personal-income-port.v1";
import type { SavingsPortV1 } from "@/savings/contracts/savings-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import {
  addMonths,
  isMonthRef,
  monthDistance,
  monthOf,
  monthRange,
} from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";

export interface MonthComputationDeps {
  wealth: Pick<StartingWealthRepository, "find">;
  income: Pick<PersonalIncomePortV1, "getMonthlyIncomeTotals">;
  ledger: Pick<LedgerPortV2, "getMyShareInputs">;
  split: Pick<IncomeSplitPortV1, "getMyShares">;
  /** ADR-012: the stored monthly summary; without it every read computes from the start. */
  summary?: Pick<BalanceSummaryRepository, "read" | "save">;
  /** Told when storing the computed months failed (balance.summary_save_failed, NFR7.19). */
  onSummarySaveFailed?: (error: unknown, months: MonthRef[]) => void;
  /**
   * Intent 261206, U6 (BR2.1, NFR1.58): the investments and redemptions of each month (contract
   * 8), read once with the other reads, from the first month not stored. Without it, both are zero.
   */
  savings?: Pick<SavingsPortV1, "getMonthlyMovements">;
  now?: () => Date;
}

/** The caller's month, as every block of the panel reads it (NFR1.36). */
export interface MonthComputation {
  month: MonthRef;
  wealth: StartingWealthV1 | null;
  /** Null without a starting wealth (BR4.6) or for a month before its start (BR1.3). */
  balance: MonthBalanceV1 | null;
  /** Her part of each organizer in the month, active and left (BR3.8). */
  organizers: OrganizerMonthShare[];
  /** Her part of the month's expenses (BR3.8): the sum of `organizers`. */
  myExpensesCents: number;
  /**
   * U6 (BR1.5): the closing balance of every month from the start to the month asked, stored or
   * computed, for the notice of an investment that leaves a month negative. Empty without a
   * balance.
   */
  closings: { month: MonthRef; closingCents: number }[];
}

/** NFR3.24, NFR7.19: a sum outside the safe integer range; a defect, never a rounded number. */
export class BalanceOverflow extends Error {
  override readonly name = "BalanceOverflow";
  constructor(
    readonly month: MonthRef,
    readonly organizerIds: string[],
  ) {
    super("A balance sum left the safe integer range");
  }
}

/** NFR3.26, NFR7.19: the sums of the panel do not close; a defect, never shown. */
export class BalanceSumMismatch extends Error {
  override readonly name = "BalanceSumMismatch";
  constructor(
    readonly month: MonthRef,
    readonly organizerIds: string[],
    readonly sums: string[],
  ) {
    super("The sums of the panel do not close");
  }
}

/** Contract 5: a malformed month or one after the current month. */
export function checkPanelMonth(month: unknown, now: Date): Result<MonthRef> {
  if (!isMonthRef(month) || monthDistance(monthOf(now), month) > 0) {
    return validation("month", "month.invalid");
  }
  return ok(month);
}

function groupByMonth<T extends { month: MonthRef }>(rows: readonly T[]): Map<MonthRef, T[]> {
  const grouped = new Map<MonthRef, T[]>();
  for (const row of rows) {
    const list = grouped.get(row.month);
    if (list) list.push(row);
    else grouped.set(row.month, [row]);
  }
  return grouped;
}

const idsOf = (organizers: readonly OrganizerMonthShare[]) => organizers.map((o) => o.organizerId);

/**
 * ADR-012: stores the past months just computed (never the current month). A write refused
 * because something changed since the read stores nothing; a failure is reported and swallowed,
 * since the answer is already computed.
 */
async function storeMonths(
  deps: MonthComputationDeps,
  version: string,
  balances: readonly MonthBalanceV1[],
  sharesOfMonth: ReadonlyMap<MonthRef, OrganizerMonthShare[]>,
  currentMonth: MonthRef,
): Promise<void> {
  if (!deps.summary) return;
  const months: StoredMonth[] = balances
    .filter((b) => monthDistance(b.month, currentMonth) > 0)
    .map((b) => toStoredMonth(b, sharesOfMonth.get(b.month) ?? []));
  if (months.length === 0) return;
  try {
    await deps.summary.save(version, months);
  } catch (error) {
    deps.onSummarySaveFailed?.(
      error,
      months.map((m) => m.month),
    );
  }
}

/**
 * F5: the computation of `month`. `wealth` may be passed when the caller already read it (the
 * balance reads it first to answer month.beforeStart without reading anything else).
 */
export async function computeMonth(
  deps: MonthComputationDeps,
  month: unknown,
  preloaded?: { wealth: StartingWealthV1 | null },
): Promise<Result<MonthComputation>> {
  const now = (deps.now ?? (() => new Date()))();
  const checked = checkPanelMonth(month, now);
  if (!checked.ok) return checked;
  const target = checked.value;
  const wealth = preloaded ? preloaded.wealth : await deps.wealth.find();
  const startsBefore = wealth !== null && monthDistance(wealth.startMonth, target) >= 0;
  let from = startsBefore ? wealth.startMonth : target;
  let opening = wealth?.amountCents ?? 0;
  let carried: MonthBalanceV1["partial"] = [];
  let version: string | null = null;
  let storedClosings: MonthComputation["closings"] = [];
  if (startsBefore && deps.summary) {
    // ADR-012: the stored months before the month asked, read before the three reads.
    const summary = await deps.summary.read(target);
    const stored = usableStoredMonths(summary.months, wealth.startMonth, target);
    const last = stored.at(-1);
    if (last) {
      from = addMonths(last.month, 1);
      opening = last.closingCents;
      carried = carriedPartial(stored);
    }
    storedClosings = stored.map((m) => ({ month: m.month, closingCents: m.closingCents }));
    version = summary.version;
  }

  // NFR1.35: the reads start before any of them ends; U6 adds the movements (NFR1.58), only
  // with a balance to compute.
  const noMovements: Result<{ month: MonthRef; investedCents: number; redeemedCents: number }[]> = {
    ok: true,
    value: [],
  };
  const [incomes, inputs, shares, movements] = await Promise.all([
    deps.income.getMonthlyIncomeTotals(from, target),
    deps.ledger.getMyShareInputs(from, target),
    deps.split.getMyShares(from, target),
    startsBefore && deps.savings
      ? deps.savings.getMonthlyMovements(from, target)
      : Promise.resolve(noMovements),
  ]);
  if (!incomes.ok) return incomes;
  if (!inputs.ok) return inputs;
  if (!shares.ok) return shares;
  if (!movements.ok) return movements;

  const inputsByMonth = groupByMonth<ShareInputV2>(inputs.value);
  const sharesByMonth = groupByMonth<MySplitShareV1>(shares.value);
  const incomeByMonth = new Map(incomes.value.map((i) => [i.month, i.totalIncomeCents]));
  const figures = new Map<MonthRef, MonthFigures>();
  const sharesOfMonth = new Map<MonthRef, OrganizerMonthShare[]>();
  let organizers: OrganizerMonthShare[] = [];
  for (const each of monthRange(from, target)) {
    const computed = organizerShares(
      each,
      inputsByMonth.get(each) ?? [],
      sharesByMonth.get(each) ?? [],
    );
    if (!computed.ok) throw new BalanceOverflow(target, []);
    const myExpenses = myExpensesOf(computed.value);
    if (!myExpenses.ok) throw new BalanceOverflow(target, idsOf(computed.value));
    figures.set(each, {
      incomeCents: incomeByMonth.get(each) ?? 0,
      myExpensesCents: myExpenses.value,
      partial: computed.value.flatMap((o) => o.partial),
    });
    sharesOfMonth.set(each, computed.value);
    if (each === target) organizers = computed.value;
  }

  let balance: MonthBalanceV1 | null = null;
  let closings: MonthComputation["closings"] = [];
  if (startsBefore) {
    const balances = computeMonthBalances({
      startingWealthCents: opening,
      startMonth: from,
      month: target,
      figures,
      carriedPartial: carried,
      movements: new Map(
        movements.value.map((m) => [
          m.month,
          { investedCents: m.investedCents, redeemedCents: m.redeemedCents },
        ]),
      ),
    });
    if (!balances.ok) throw new BalanceOverflow(target, idsOf(organizers));
    balance = balances.value.at(-1) ?? null;
    closings = [
      ...storedClosings,
      ...balances.value.map((b) => ({ month: b.month, closingCents: b.closingCents })),
    ];
    if (version !== null) {
      await storeMonths(deps, version, balances.value, sharesOfMonth, monthOf(now));
    }
  }
  return ok({
    month: target,
    wealth,
    balance,
    organizers,
    myExpensesCents: figures.get(target)?.myExpensesCents ?? 0,
    closings,
  });
}

/**
 * F6, BR5.2, BR5.3: the organizer and category rows of the month. Every active organizer has a
 * row, zero included; an organizer the caller left has one only with a part above zero (BR3.3).
 * Largest part first; ties by id (the screen orders the ties by name).
 */
export function breakdownOf(
  computation: MonthComputation,
  activeOrganizerIds: readonly string[],
): MonthBreakdownV1 {
  const computed = new Map(computation.organizers.map((o) => [o.organizerId, o]));
  const rows = new Map<string, MonthBreakdownV1["byOrganizer"][number]>();
  for (const organizerId of activeOrganizerIds) {
    const share = computed.get(organizerId);
    if (share?.left) continue;
    rows.set(organizerId, { organizerId, myShareCents: share?.myShareCents ?? 0, left: false });
  }
  for (const share of computation.organizers) {
    // A left organizer shows only with its part (BR3.3); an active one the list above did not
    // know (read in another moment) keeps its part too, so the rows still close.
    if (rows.has(share.organizerId) || share.myShareCents === 0) continue;
    rows.set(share.organizerId, {
      organizerId: share.organizerId,
      myShareCents: share.myShareCents,
      left: share.left,
    });
  }
  const byOrganizer = [...rows.values()].sort(
    (a, b) =>
      b.myShareCents - a.myShareCents ||
      (a.organizerId < b.organizerId ? -1 : a.organizerId > b.organizerId ? 1 : 0),
  );
  const byCategory = computation.organizers.flatMap((o) =>
    o.byCategory.map((c) => ({
      categoryId: c.categoryId,
      organizerId: o.organizerId,
      myShareCents: c.myShareCents,
    })),
  );
  const checked = reconcile({
    myExpensesCents: computation.myExpensesCents,
    byOrganizer,
    byCategory,
  });
  if (!checked.ok) {
    const organizerIds = idsOf(computation.organizers);
    if (checked.error === "OVERFLOW") throw new BalanceOverflow(computation.month, organizerIds);
    throw new BalanceSumMismatch(computation.month, organizerIds, checked.sums);
  }
  return { byOrganizer, byCategory };
}

/**
 * F7, BR5.4: the month list with what counts for the caller. `expenses` are the month's expenses
 * of her active organizers; `viewers` her membership in each of them (for the marks). The lines
 * add up to her part of the month's expenses (NFR3.26).
 */
export function expenseLinesOf(
  computation: MonthComputation,
  expenses: readonly ExpenseViewV2[],
  viewers: ReadonlyMap<string, string>,
): MonthExpenseLineV1[] {
  const organizerIds = idsOf(computation.organizers);
  const lines = monthExpenseLines(expenses, computation.organizers, viewers);
  if (!lines.ok) throw new BalanceOverflow(computation.month, organizerIds);
  const checked = reconcile({
    myExpensesCents: computation.myExpensesCents,
    byOrganizer: [{ myShareCents: computation.myExpensesCents }],
    byCategory: [{ myShareCents: computation.myExpensesCents }],
    lines: lines.value,
  });
  if (!checked.ok) {
    if (checked.error === "OVERFLOW") throw new BalanceOverflow(computation.month, organizerIds);
    throw new BalanceSumMismatch(computation.month, organizerIds, checked.sums);
  }
  return lines.value;
}
