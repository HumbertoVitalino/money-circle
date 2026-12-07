// ledger/contracts/ledger-port.v2.ts — owner: Ledger (contract 2, intent 261206)
// The V2 is born in U1, without incomes, and replaces LedgerPortV1 (Q1 of the contract design):
// `kind` leaves the views, MonthTotalsV2 has only expenses and getCategoryUsage has no kind. Later
// units add, as additive changes: U3 `ownership`, the confirmations and getMyShareInputs (which
// replace `splitMode`); U5 `card` and `invoiceMonth`; U7 `paidWithBenefitId` and getBenefitUsage.
import type { CategoryId, CategoryUsageV1 } from "@/categories/contracts/categories-port.v1";
import type { MembershipId, OrganizerId } from "@/organizers/contracts/organizers-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export type MonthRef = string; // "YYYY-MM", America/Sao_Paulo

export interface ExpenseViewV2 {
  transactionId: string;
  organizerId: OrganizerId;
  amountCents: number; // integer cents, > 0; always an expense
  categoryId: CategoryId;
  occurredOn: string; // "YYYY-MM-DD"
  description: string | null;
  authorMembershipId: MembershipId;
  /** The split mark of the first delivery, kept until U3 brings `ownership`; null in Pessoal. */
  splitMode: "split" | "individual" | null;
  recurring: boolean;
  installment: { number: number; count: number } | null; // "n/N"
}

export interface MonthTotalsV2 {
  expenseCents: number;
}

/** The first and the last month with an expense. */
export interface MonthRangeV2 {
  first: MonthRef;
  last: MonthRef;
}

export interface LedgerPortV2 {
  /** Idempotent; safe when two members open the same month at once. */
  ensureMonth(organizerId: OrganizerId, month: MonthRef): Promise<Result<void>>;
  /** Most recent first, 50 per page. Callers run ensureMonth first. */
  listMonthExpenses(
    organizerId: OrganizerId,
    month: MonthRef,
    page: { cursor?: string; limit: 50 },
  ): Promise<Result<{ items: ExpenseViewV2[]; nextCursor: string | null }>>;
  getMonthTotals(organizerId: OrganizerId, month: MonthRef): Promise<Result<MonthTotalsV2>>;
  /** Expense totals per category, archived categories included. */
  getMonthExpensesByCategory(
    organizerId: OrganizerId,
    month: MonthRef,
  ): Promise<Result<{ categoryId: CategoryId; totalCents: number }[]>>;
  /** One entry per month in [from, to]. */
  getMonthlyTotals(
    organizerId: OrganizerId,
    from: MonthRef,
    to: MonthRef,
  ): Promise<Result<({ month: MonthRef } & MonthTotalsV2)[]>>;
  /** All expenses of the given organizers in [from, to]; never income data. */
  listExpensesForExport(
    organizerIds: OrganizerId[],
    from: MonthRef,
    to: MonthRef,
  ): Promise<Result<ExpenseViewV2[]>>;
  /** Sum of the expenses marked "split" in the month (U3 narrows it). */
  getSplitExpensesTotal(
    organizerId: OrganizerId,
    month: MonthRef,
  ): Promise<Result<{ totalCents: number }>>;
  /** Uses of each category by the caller's membership in the organizer (FR3.4). */
  getCategoryUsage(organizerId: OrganizerId): Promise<Result<CategoryUsageV1[]>>;
  /** How many transactions the organizer has, for the delete confirmation (BR12.1). */
  countOrganizerTransactions(organizerId: OrganizerId): Promise<Result<{ count: number }>>;
  /** NOT_FOUND unless the caller is an active member of each organizer. */
  getTransactionMonthRange(organizerIds: OrganizerId[]): Promise<Result<MonthRangeV2 | null>>;
  /** Ensures `month` of each organizer, then its totals, one entry per organizer in order. */
  getMonthTotalsByOrganizer(
    organizerIds: OrganizerId[],
    month: MonthRef,
  ): Promise<Result<({ organizerId: OrganizerId } & MonthTotalsV2)[]>>;
}
