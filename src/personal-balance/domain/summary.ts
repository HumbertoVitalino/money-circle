// PersonalBalance domain (intent 261206, U4; ADR-012, BR4.1 to BR4.3): the stored monthly summary.
// A past month already computed is kept with what the next months need: its income, the caller's
// part of the expenses, the closing balance and her part of each organizer with the situation of
// its Divisão. The database stops serving the stored months from the changed month on (NFR9.1); the
// computation starts again from the first month not stored, with the closing balance of the last
// stored month as its opening and the partial marks of the stored months carried over (BR4.3). The
// result is the same as computing from the start.
import type {
  MonthBalanceV1,
  PartialItemV1,
} from "@/personal-balance/contracts/personal-balance-port.v1";
import { addMonths, type MonthRef } from "@/shared-kernel/month-ref";
import type { OrganizerMonthShare } from "./share-lines";

/**
 * The situation stored for an organizer month. `waiting` and `left-unsettled` are stored only when
 * they leave the month partial (BR4.3): a waiting split without split expenses decides nothing and
 * is stored as `none`, like a personal organizer or a month without an answer of the Divisão.
 */
export type StoredSplitStatus =
  "frozen" | "no-split" | "waiting" | "complete" | "left-unsettled" | "none";

export interface StoredOrganizerMonth {
  organizerId: string;
  myShareCents: number;
  splitStatus: StoredSplitStatus;
  left: boolean;
}

export interface StoredMonth {
  month: MonthRef;
  incomeCents: number;
  myExpensesCents: number;
  closingCents: number;
  /** Ordered by organizerId. */
  organizers: StoredOrganizerMonth[];
}

/** The situation to store for one organizer month (see StoredSplitStatus). */
export function storedSplitStatus(share: OrganizerMonthShare): StoredSplitStatus {
  if (share.partial.some((p) => p.reason === "split-waiting")) return "waiting";
  if (share.partial.some((p) => p.reason === "left-unsettled")) return "left-unsettled";
  switch (share.quotaSource) {
    case "frozen":
    case "complete":
    case "no-split":
      return share.quotaSource;
    default:
      return "none";
  }
}

const byOrganizerId = (a: { organizerId: string }, b: { organizerId: string }) =>
  a.organizerId < b.organizerId ? -1 : a.organizerId > b.organizerId ? 1 : 0;

/** One computed month as it is stored. */
export function toStoredMonth(
  balance: MonthBalanceV1,
  organizers: readonly OrganizerMonthShare[],
): StoredMonth {
  return {
    month: balance.month,
    incomeCents: balance.incomeCents,
    myExpensesCents: balance.myExpensesCents,
    closingCents: balance.closingCents,
    organizers: organizers
      .map((o) => ({
        organizerId: o.organizerId,
        myShareCents: o.myShareCents,
        splitStatus: storedSplitStatus(o),
        left: o.left,
      }))
      .sort(byOrganizerId),
  };
}

/**
 * The stored months that can be used for `month`: the ones that follow each other from the start
 * month without a gap and come before `month`. Anything after a gap is computed again.
 */
export function usableStoredMonths(
  months: readonly StoredMonth[],
  startMonth: MonthRef,
  month: MonthRef,
): StoredMonth[] {
  const byMonth = new Map(months.map((m) => [m.month, m]));
  const usable: StoredMonth[] = [];
  for (let next = startMonth; next < month; next = addMonths(next, 1)) {
    const stored = byMonth.get(next);
    if (!stored) break;
    usable.push(stored);
  }
  return usable;
}

/** The month's own partial items, from the stored organizer rows (BR4.3). */
export function storedPartial(month: StoredMonth): PartialItemV1[] {
  return [...month.organizers].sort(byOrganizerId).flatMap((o): PartialItemV1[] => {
    if (o.splitStatus === "waiting") {
      return [{ organizerId: o.organizerId, month: month.month, reason: "split-waiting" }];
    }
    if (o.splitStatus === "left-unsettled") {
      return [{ organizerId: o.organizerId, month: month.month, reason: "left-unsettled" }];
    }
    return [];
  });
}

/** The partial items the stored months carry to the next ones, oldest first (BR4.3). */
export function carriedPartial(months: readonly StoredMonth[]): PartialItemV1[] {
  return months.flatMap(storedPartial);
}
