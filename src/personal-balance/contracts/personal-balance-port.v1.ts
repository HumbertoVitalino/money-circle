// personal-balance/contracts/personal-balance-port.v1.ts — owner: PersonalBalance (contract 5,
// intent 261206). Offered by U4: the starting wealth, the balance and the reads of the panel,
// always only of the caller (BR8.1). U5 to U7 change rules behind it, never its shape.
import type { CategoryId } from "@/categories/contracts/categories-port.v1";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import type { OrganizerId } from "@/organizers/contracts/organizers-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export interface StartingWealthV1 {
  /** >= 0 (BR1.1). */
  amountCents: number;
  /** The month first informed: the balance starts here (BR1.2). */
  startMonth: MonthRef;
}

export type PartialReasonV1 = "split-waiting" | "left-unsettled" | "earlier-month-partial";

export interface PartialItemV1 {
  organizerId: OrganizerId;
  /** The month it comes from; on earlier-month-partial, the origin month (BR4.3). */
  month: MonthRef;
  reason: PartialReasonV1;
}

export interface MonthBalanceV1 {
  month: MonthRef;
  /** May be negative. */
  openingCents: number;
  incomeCents: number;
  myExpensesCents: number;
  /** U6. */
  investedCents: number;
  /** U6. */
  redeemedCents: number;
  /** opening + income − myExpenses − invested + redeemed (BR4.1). */
  closingCents: number;
  /** [] = complete. */
  partial: PartialItemV1[];
}

export type ExpenseMarkV1 =
  | "personal"
  | "split"
  | "mine"
  | "someone-else"
  | "pending-mine"
  | "pending-other"
  | "refused-mine"
  | "refused-other"
  | "split-waiting"
  | "left-organizer";

/** U4 (BR5.4). One expense of the month, or the summary row of an organizer the caller left. */
export interface MonthExpenseLineV1 {
  /** Null only on the left-organizer summary row. */
  transactionId: string | null;
  organizerId: OrganizerId;
  /** Null only on the summary row. */
  categoryId: CategoryId | null;
  /** "YYYY-MM-DD"; null only on the summary row. */
  occurredOn: string | null;
  description: string | null;
  /** The whole expense; null on the summary row. */
  amountCents: number | null;
  /** What counts for the caller (BR3.6, distributed over the whole month). */
  myValueCents: number;
  mark: ExpenseMarkV1;
  /** The named member of a "member" expense, for the label of the mark. */
  ownerMembershipId: string | null;
  authorMembershipId: string | null;
}

export interface MonthBreakdownV1 {
  byOrganizer: { organizerId: OrganizerId; myShareCents: number; left: boolean }[];
  /** categoryId null on the "Divisão congelada" row and on the row of an organizer she left. */
  byCategory: { categoryId: CategoryId | null; organizerId: OrganizerId; myShareCents: number }[];
}

export interface PersonalBalancePortV1 {
  getStartingWealth(): Promise<Result<StartingWealthV1 | null>>;
  /** VALIDATION when negative or above 9 999 999 999 (BR1.1). Changes every month from the start. */
  setStartingWealth(amountCents: number): Promise<Result<StartingWealthV1 & { created: boolean }>>;
  /**
   * NOT_FOUND without a starting wealth (BR4.6); VALIDATION month.beforeStart before the start
   * month (BR1.3) and month.invalid for a malformed or future month.
   */
  getMonthBalance(month: MonthRef): Promise<Result<MonthBalanceV1>>;
  /** The organizer amounts add up exactly to myExpensesCents (BR5.2). */
  getMyMonthBreakdown(month: MonthRef): Promise<Result<MonthBreakdownV1>>;
  /** The month list with what counts for the caller; the lines add up to myExpensesCents. */
  getMyMonthExpenses(month: MonthRef): Promise<Result<MonthExpenseLineV1[]>>;
  /** Organizer header (BR7.1). NOT_FOUND when not an active member. */
  getMyOrganizerShare(
    organizerId: OrganizerId,
    month: MonthRef,
  ): Promise<Result<{ myShareCents: number; partial: boolean }>>;
  /**
   * U6 (BR2.3, Q4): the closing balance of the current month plus the current value of every
   * savings box; VALIDATION month.notCurrent for any other month.
   */
  getTotalWealth(month: MonthRef): Promise<Result<{ totalCents: number }>>;
}
