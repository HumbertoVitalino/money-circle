// MonthlyOverview application: the month of an organizer, read only through the ports of
// Ledger and Categories (unit-of-work U5, ADR-005: never IncomeSplit). The callers run it inside
// the person's transaction, so the home and the summary are each one round trip (BR19.14).
// - readMonthSummary: the BalanceCard (BR19.1, BR19.2, NFR1.17).
// - readMonthOverview: the summary of T7, with the totals, the bars by category and the last 6
//   months read together after each month of the window is ensured (BR19.3–BR19.5, NFR1.18).
// Intent 261206, U1: organizers hold only expenses (LedgerPortV2), so the month has no income
// path; until U4 brings the person's balance, the balance of an organizer is minus its expenses.
import type { CategoriesPortV1 } from "@/categories/contracts/categories-port.v1";
import type { LedgerPortV2, MonthTotalsV2 } from "@/ledger/contracts/ledger-port.v2";
import {
  type CategoryShare,
  categoryShares,
  OTHERS_CATEGORY_NAME,
} from "@/monthly-overview/domain/category-shares";
import {
  type MonthlyTotals,
  monthlyPoints,
  sixMonthWindow,
} from "@/monthly-overview/domain/month-window";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { Money } from "@/shared-kernel/money";
import { isMonthRef, monthRange } from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";

/** MonthSummary (entities.md): the BalanceCard of a month. */
export interface MonthSummary {
  organizerId: string;
  month: string;
  expenseCents: number;
  /** − expenseCents (no income in organizers since intent 261206, U1); zero or negative. */
  balanceCents: number;
}

/** The summary of T7 for one organizer and month. */
export interface MonthOverview {
  summary: MonthSummary;
  /** Empty when the month has no expense ("Sem gastos neste mês."). */
  categories: CategoryShare[];
  /** The months of the 6-month window with any transaction, oldest first. */
  months: MonthlyTotals[];
}

export interface MonthSummaryDeps {
  ledger: Pick<LedgerPortV2, "getMonthTotals">;
}

export interface MonthOverviewDeps {
  ledger: Pick<
    LedgerPortV2,
    "ensureMonth" | "getMonthTotals" | "getMonthExpensesByCategory" | "getMonthlyTotals"
  >;
  categories: Pick<CategoriesPortV1, "getCategoryNames" | "orderForQuickRecord">;
}

/** BR19.1: the balance in integer cents, refusing any value outside the safe integer range. */
export function balanceOf(totals: MonthTotalsV2): number {
  return Money.ofCents(0).subtract(Money.ofCents(totals.expenseCents)).cents;
}

/** BR19.1: the month's totals (the port ensures the month first) and its balance. */
export async function readMonthSummary(
  deps: MonthSummaryDeps,
  organizerId: string,
  month: string,
): Promise<Result<MonthSummary>> {
  const totals = await deps.ledger.getMonthTotals(organizerId, month);
  if (!totals.ok) return totals;
  return ok({
    organizerId,
    month,
    expenseCents: totals.value.expenseCents,
    balanceCents: balanceOf(totals.value),
  });
}

/** BR19.3–BR19.5: the summary of `month`; NOT_FOUND for a non-member (BR19.12). */
export async function readMonthOverview(
  deps: MonthOverviewDeps,
  organizerId: string,
  month: string,
): Promise<Result<MonthOverview>> {
  if (!isMonthRef(month)) return validation("month", "month.invalid");
  const window = sixMonthWindow(month);
  for (const each of monthRange(window.from, window.to)) {
    const ensured = await deps.ledger.ensureMonth(organizerId, each);
    if (!ensured.ok) return ensured;
  }
  const summary = await readMonthSummary(deps, organizerId, month);
  if (!summary.ok) return summary;
  const categories = await readCategoryShares(deps, organizerId, month);
  if (!categories.ok) return categories;
  const monthly = await deps.ledger.getMonthlyTotals(organizerId, window.from, window.to);
  if (!monthly.ok) return monthly;
  return ok({
    summary: summary.value,
    categories: categories.value,
    months: monthlyPoints(monthly.value),
  });
}

/** BR19.3, BR19.4: the bars, with the names of archived categories too. */
async function readCategoryShares(
  deps: MonthOverviewDeps,
  organizerId: string,
  month: string,
): Promise<Result<CategoryShare[]>> {
  const spent = await deps.ledger.getMonthExpensesByCategory(organizerId, month);
  if (!spent.ok) return spent;
  if (spent.value.length === 0) return ok([]);
  const names = await deps.categories.getCategoryNames(
    organizerId,
    spent.value.map((s) => s.categoryId),
  );
  if (!names.ok) return names;
  const active = await deps.categories.orderForQuickRecord(organizerId, "expense", []);
  if (!active.ok) return active;
  const nameOf = new Map(names.value.map((c) => [c.categoryId, c.name]));
  const others = active.value.find((c) => c.name === OTHERS_CATEGORY_NAME) ?? null;
  return ok(
    categoryShares(
      spent.value.map((s) => ({
        categoryId: s.categoryId,
        name: nameOf.get(s.categoryId) ?? "",
        totalCents: s.totalCents,
      })),
      others ? { categoryId: others.categoryId, name: others.name } : null,
    ),
  );
}
