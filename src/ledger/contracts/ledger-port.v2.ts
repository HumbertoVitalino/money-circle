// ledger/contracts/ledger-port.v2.ts — owner: Ledger (contract 2, intent 261206)
// The V2 is born in U1, without incomes, and replaces LedgerPortV1 (Q1 of the contract design):
// `kind` leaves the views, MonthTotalsV2 has only expenses and getCategoryUsage has no kind. Later
// units add, as additive changes: U5 `card` and `invoiceMonth`; U7 `paidWithBenefitId` and
// getBenefitUsage.
// U3 (contract 2): `ownership` replaces `splitMode` in ExpenseViewV2 (OwnershipV2, with the
// `confirmationRevision` of a "member" expense, NFR3.16); getMyShareInputs, listMyPendingConfirmations
// and listMyRefusedExpenses come in (the two lists hold at most 100, NFR1.22); the month totals and
// the per-category totals leave out pending and refused expenses (BR7.2); getSplitExpensesTotal
// sums only "split" (BR7.1).
// U4 (contract 2, additive): listMyMonthExpenses (BR5.4); getMyShareInputs reads
// app.my_share_inputs and includes the organizers the caller left, up to the exit month, without
// category (ShareInputV2.leftOrganizer, BR3.3); getMonthTotalsByOrganizer answers
// outsideTotalCents, the pending and refused expenses left out of the total (BR7.4).
// U5 (contract 2, additive): ExpenseViewV2.card, also on a purchase without installments
// (`cardId` and `invoiceMonth`); every month reader counts a card purchase in its invoice month
// (`counting_month`, BR3.4), so ShareInputV2.month is the invoice month of a card purchase. The
// card is checked through CardsPortV1 (canUseCard, getClosingDay) and again by the database.
// U7 (contract 3, additive): the writes of an expense and of a series take `paidWithBenefitId`
// (checked through BenefitsPortV1.isMyActiveBenefit and again by app.check_paid_with_benefit,
// BR2.1); ExpenseViewV2.paidWithBenefit is the author's benefit, "other" for the other members
// (BR2.5, NFR2.50); getBenefitUsage reads app.my_benefit_usage (BR1.7).
import type { BenefitId, BenefitKindV1 } from "@/benefits/contracts/benefits-port.v1";
import type { CategoryId, CategoryUsageV1 } from "@/categories/contracts/categories-port.v1";
import type { MembershipId, OrganizerId } from "@/organizers/contracts/organizers-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export type MonthRef = string; // "YYYY-MM", America/Sao_Paulo

/** U3. One value domain: TS type, DB check, zod schema and UI options (ADR-014). */
export type OwnershipV2 =
  | { kind: "split" } // Dividida
  | { kind: "author" } // Só minha (of the author)
  | {
      kind: "member";
      ownerMembershipId: MembershipId;
      confirmation: "pending" | "confirmed" | "refused";
      /** NFR3.16: sent back with the answer; a stale one is CONFLICT. */
      confirmationRevision: number;
      /** BR6.3: the named membership has ended. */
      ownerEnded: boolean;
    };

export interface ExpenseViewV2 {
  transactionId: string;
  organizerId: OrganizerId;
  amountCents: number; // integer cents, > 0; always an expense
  categoryId: CategoryId;
  occurredOn: string; // "YYYY-MM-DD"
  description: string | null;
  authorMembershipId: MembershipId;
  /** U3; null in personal organizers. */
  ownership: OwnershipV2 | null;
  recurring: boolean;
  installment: { number: number; count: number } | null; // "n/N"
  /**
   * Intent 261206, U5 (BR3.1, BR3.3): the card of a purchase, with or without installments, and
   * its invoice month, the month it counts in (BR3.4); null without a card.
   */
  card: { cardId: string; invoiceMonth: MonthRef } | null;
  /**
   * Intent 261206, U7 (BR2.5, NFR2.50): the benefit that paid the expense. The author reads her
   * benefit and its kind; the other members read only "other", without kind nor id; null when it
   * was not paid with a benefit. Optional only for the views built before U7 (always set by the
   * Ledger since U7).
   */
  paidWithBenefit?: PaidWithBenefitV2;
}

/** Intent 261206, U7 (BR2.5): what a reader learns about the benefit that paid an expense. */
export type PaidWithBenefitV2 = { benefitId: BenefitId; kind: BenefitKindV1 } | "other" | null;

/** Intent 261206, U7 (BR1.7): one row of the month's use of a benefit, from app.my_benefit_usage. */
export interface BenefitUsageV2 {
  /** Null, with the category, on the one row of the organizers the caller left. */
  organizerId: OrganizerId | null;
  categoryId: CategoryId | null;
  totalCents: number;
  count: number;
}

/** U5 (NFR2.37): an exported expense, with the card's name only when the exporter reads it. */
export type ExportExpenseViewV2 = ExpenseViewV2 & { cardName: string | null };

export interface MonthTotalsV2 {
  /** Pending and refused expenses excluded (BR7.2), also in the per-category totals. */
  expenseCents: number;
}

/**
 * U3. What the PersonalBalance needs to compute "minha parte"; never other people's data. One row
 * per organizer, month, category and rule, with the sum of the expenses in integer cents
 * (NFR1.23: one row per expense is too slow with 10 organizers of 10.000 expenses).
 */
export interface ShareInputV2 {
  organizerId: OrganizerId;
  organizerKind: "personal" | "shared";
  /** The month the expense counts in: the invoice month of a card purchase (U5), else occurredOn. */
  month: MonthRef;
  /** U4: null only on the rows of an organizer the caller left (BR3.3). */
  categoryId: CategoryId | null;
  amountCents: number;
  /** full: personal, author is me, or member=me confirmed; split: Dividida; zero otherwise. */
  rule: "full" | "split" | "zero";
  /** U4 (BR3.3): a month of an organizer the caller left, up to the exit month. */
  leftOrganizer: boolean;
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
  ): Promise<Result<ExportExpenseViewV2[]>>;
  /** Sum of the "split" expenses of the month (U3, BR7.1). */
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
  /**
   * Ensures `month` of each organizer, then its totals, one entry per organizer in order. U4
   * (BR7.4): `outsideTotalCents` is the sum of the pending and refused expenses, left out of
   * `expenseCents`.
   */
  getMonthTotalsByOrganizer(
    organizerIds: OrganizerId[],
    month: MonthRef,
  ): Promise<Result<({ organizerId: OrganizerId; outsideTotalCents: number } & MonthTotalsV2)[]>>;
  /**
   * U3. Ensures each month of each of the caller's organizers, then returns the caller's share
   * inputs in [from, to] (BR7.4). U4: read through app.my_share_inputs, with the organizers she
   * left up to the exit month and without category (BR3.3); those are never ensured.
   */
  getMyShareInputs(from: MonthRef, to: MonthRef): Promise<Result<ShareInputV2[]>>;
  /**
   * U4 (BR5.4). Ensures the month of every organizer where the caller is an active member, then
   * returns all of its expenses, most recent first. Never an organizer she left.
   */
  listMyMonthExpenses(month: MonthRef): Promise<Result<ExpenseViewV2[]>>;
  /** U3. Expenses named for the caller and still pending (FR6.6); at most 100, most recent first. */
  listMyPendingConfirmations(): Promise<Result<ExpenseViewV2[]>>;
  /** U3. Expenses the caller launched that the named member refused (FR6.5); at most 100. */
  listMyRefusedExpenses(): Promise<Result<ExpenseViewV2[]>>;
  /**
   * Intent 261206, U7 (BR1.7, NFR2.47): the caller's expenses paid with one of her benefits in the
   * month, by organizer and category, through the restricted read app.my_benefit_usage, which
   * includes the organizers she left (one row without organizer nor category). A benefit that is
   * not hers answers an empty list.
   */
  getBenefitUsage(benefitId: BenefitId, month: MonthRef): Promise<Result<BenefitUsageV2[]>>;
}
