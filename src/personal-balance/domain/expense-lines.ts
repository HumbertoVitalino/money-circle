// PersonalBalance domain (intent 261206, U4; BR5.4, BR5.5): the month list with what counts for
// the caller. One line per expense of each active organizer, with the mark in text and the value:
// whole for what is hers, the distributed part (BR3.6) for a split one, zero for what does not
// count. An organizer she left becomes one summary line. The lines add up to her part of the
// month's expenses; the filters use the category key of BR5.3 and the footer sums the filtered
// lines.
import type { ExpenseViewV2 } from "@/ledger/contracts/ledger-port.v2";
import type {
  ExpenseMarkV1,
  MonthExpenseLineV1,
} from "@/personal-balance/contracts/personal-balance-port.v1";
import { sumCents } from "@/shared-kernel/money";
import { categoryKey } from "./category-key";
import { distributeShare } from "./distribute-share";
import { type Computed, type OrganizerMonthShare, overflowed } from "./share-lines";

/** Intent 261206, U7 (BR2.3): paid with a VR or VA, of hers or (masked) of someone else. */
export function isPaidWithBenefit(expense: Pick<ExpenseViewV2, "paidWithBenefit">): boolean {
  return expense.paidWithBenefit !== undefined && expense.paidWithBenefit !== null;
}

/** The quota sources whose split expenses count by the distributed part. */
const QUOTA_COUNTS = new Set(["frozen", "complete", "no-split"]);

/** BR5.4: the mark and whether the whole amount counts, for an expense that is not split. */
function markOf(
  expense: ExpenseViewV2,
  kind: "personal" | "shared",
  viewer: string | undefined,
): { mark: ExpenseMarkV1; whole: boolean } {
  if (kind === "personal") return { mark: "personal", whole: true };
  const ownership = expense.ownership;
  if (ownership?.kind === "author") {
    return expense.authorMembershipId === viewer
      ? { mark: "mine", whole: true }
      : { mark: "someone-else", whole: false };
  }
  if (ownership?.kind === "member") {
    const named = ownership.ownerMembershipId === viewer;
    switch (ownership.confirmation) {
      case "confirmed":
        return named ? { mark: "mine", whole: true } : { mark: "someone-else", whole: false };
      case "pending":
        return { mark: named ? "pending-mine" : "pending-other", whole: false };
      case "refused":
        return { mark: named ? "refused-mine" : "refused-other", whole: false };
    }
  }
  return { mark: "someone-else", whole: false };
}

/**
 * The lines of the month. `expenses` are the month's expenses of the active organizers, most
 * recent first; `organizers` the caller's part of each organizer (organizerShares); `viewers` her
 * membership in each active organizer.
 */
export function monthExpenseLines(
  expenses: readonly ExpenseViewV2[],
  organizers: readonly OrganizerMonthShare[],
  viewers: ReadonlyMap<string, string>,
): Computed<MonthExpenseLineV1[]> {
  const shareOf = new Map(organizers.map((o) => [o.organizerId, o]));
  const splitValues = new Map<string, number>();
  const orphanLines: MonthExpenseLineV1[] = [];
  for (const organizer of organizers) {
    if (organizer.left || !QUOTA_COUNTS.has(organizer.quotaSource)) continue;
    const split = expenses
      .filter((e) => e.organizerId === organizer.organizerId && e.ownership?.kind === "split")
      .map((e) => ({
        transactionId: e.transactionId,
        categoryId: e.categoryId,
        occurredOn: e.occurredOn,
        amountCents: e.amountCents,
      }));
    const distributed = distributeShare(organizer.quotaCents, organizer.splitByCategory, split);
    for (const [id, cents] of distributed.byExpense) splitValues.set(id, cents);
    if (distributed.frozenOrphanCents > 0) {
      // BR3.7: a frozen quota without split expenses keeps a line, so the list still closes.
      orphanLines.push({
        transactionId: null,
        organizerId: organizer.organizerId,
        categoryId: null,
        occurredOn: null,
        description: null,
        amountCents: null,
        myValueCents: distributed.frozenOrphanCents,
        mark: "split",
        ownerMembershipId: null,
        authorMembershipId: null,
      });
    }
  }

  const lines: MonthExpenseLineV1[] = [];
  for (const expense of expenses) {
    const organizer = shareOf.get(expense.organizerId);
    const kind = organizer?.organizerKind ?? "shared";
    let mark: ExpenseMarkV1;
    let value: number;
    if (kind === "shared" && expense.ownership?.kind === "split") {
      const counts = organizer !== undefined && QUOTA_COUNTS.has(organizer.quotaSource);
      mark = counts ? "split" : "split-waiting";
      value = counts ? (splitValues.get(expense.transactionId) ?? 0) : 0;
    } else {
      const decided = markOf(expense, kind, viewers.get(expense.organizerId));
      mark = decided.mark;
      // Intent 261206, U7 (BR2.3): an expense paid with a benefit keeps its mark and counts zero.
      value = decided.whole && !isPaidWithBenefit(expense) ? expense.amountCents : 0;
    }
    lines.push({
      transactionId: expense.transactionId,
      organizerId: expense.organizerId,
      categoryId: expense.categoryId,
      occurredOn: expense.occurredOn,
      description: expense.description,
      amountCents: expense.amountCents,
      myValueCents: value,
      mark,
      ownerMembershipId:
        expense.ownership?.kind === "member" ? expense.ownership.ownerMembershipId : null,
      authorMembershipId: expense.authorMembershipId,
    });
  }

  const summaries: MonthExpenseLineV1[] = organizers
    .filter((o) => o.left && o.myShareCents > 0)
    .map((o) => ({
      transactionId: null,
      organizerId: o.organizerId,
      categoryId: null,
      occurredOn: null,
      description: null,
      amountCents: null,
      myValueCents: o.myShareCents,
      mark: "left-organizer",
      ownerMembershipId: null,
      authorMembershipId: null,
    }));
  const all = [...lines, ...orphanLines, ...summaries];
  return sumCents(all.map((l) => l.myValueCents)).ok ? { ok: true, value: all } : overflowed;
}

export interface LineFilter {
  organizerId?: string;
  /** A category name; lines match by its key (BR5.3). */
  categoryName?: string;
}

/**
 * BR5.5: the lines of the filter and the footer. The summary line of an organizer she left (and
 * the "Divisão congelada" line, without category) shows only without a category filter.
 */
export function filterLines(
  lines: readonly MonthExpenseLineV1[],
  filter: LineFilter,
  categoryNames: ReadonlyMap<string, string>,
): Computed<{ lines: MonthExpenseLineV1[]; footerCents: number }> {
  const key = filter.categoryName === undefined ? null : categoryKey(filter.categoryName);
  const kept = lines.filter((line) => {
    if (filter.organizerId !== undefined && line.organizerId !== filter.organizerId) return false;
    if (key === null) return true;
    if (line.categoryId === null) return false;
    const name = categoryNames.get(line.categoryId);
    return name !== undefined && categoryKey(name) === key;
  });
  const footer = sumCents(kept.map((l) => l.myValueCents));
  return footer.ok ? { ok: true, value: { lines: kept, footerCents: footer.cents } } : overflowed;
}
