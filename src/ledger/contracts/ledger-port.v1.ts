// ledger/contracts/ledger-port.v1.ts — owner: Ledger
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { OrganizerId, MembershipId } from "@/organizers/contracts/organizers-port.v1";
import type {
  CategoryId,
  CategoryUsageV1,
  TransactionKind,
} from "@/categories/contracts/categories-port.v1";

export type MonthRef = string; // "YYYY-MM", America/Sao_Paulo

export interface TransactionViewV1 {
  transactionId: string;
  organizerId: OrganizerId;
  kind: TransactionKind;
  amountCents: number; // integer cents, > 0
  categoryId: CategoryId;
  occurredOn: string; // "YYYY-MM-DD"
  description: string | null;
  authorMembershipId: MembershipId;
  splitMode: "split" | "individual" | null; // null in personal organizers
  recurring: boolean;
  installment: { number: number; count: number } | null; // "n/N"
}

export interface MonthTotalsV1 {
  incomeCents: number;
  expenseCents: number;
}

export interface LedgerPortV1 {
  /** U4. Idempotent; safe when two members open the same month at once. Materializes recurring occurrences of `month`. */
  ensureMonth(organizerId: OrganizerId, month: MonthRef): Promise<Result<void>>;
  /** U1. Most recent first, 50 per page. Callers run ensureMonth first once U4 exists. */
  listMonthTransactions(
    organizerId: OrganizerId,
    month: MonthRef,
    page: { cursor?: string; limit: 50 },
  ): Promise<Result<{ items: TransactionViewV1[]; nextCursor: string | null }>>;
  /** U4. */
  getMonthTotals(organizerId: OrganizerId, month: MonthRef): Promise<Result<MonthTotalsV1>>;
  /** U4. Expense totals per category, archived categories included. */
  getMonthExpensesByCategory(
    organizerId: OrganizerId,
    month: MonthRef,
  ): Promise<Result<{ categoryId: CategoryId; totalCents: number }[]>>;
  /** U4. One entry per month in [from, to]. */
  getMonthlyTotals(
    organizerId: OrganizerId,
    from: MonthRef,
    to: MonthRef,
  ): Promise<Result<({ month: MonthRef } & MonthTotalsV1)[]>>;
  /** U4. All transactions of the given organizers in [from, to]; never income data (FR9.1). */
  listTransactionsForExport(
    organizerIds: OrganizerId[],
    from: MonthRef,
    to: MonthRef,
  ): Promise<Result<TransactionViewV1[]>>;
  /** U4. Sum of expenses marked "split" in the month (FR8.5). */
  getSplitExpensesTotal(
    organizerId: OrganizerId,
    month: MonthRef,
  ): Promise<Result<{ totalCents: number }>>;
  /** U2. Uses of each category by the caller's membership in the organizer (FR3.4). */
  getCategoryUsage(
    organizerId: OrganizerId,
    kind: TransactionKind,
  ): Promise<Result<CategoryUsageV1[]>>;
}
