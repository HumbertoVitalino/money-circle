// PersonalBalance domain (intent 261206, U4; BR3.1 to BR3.5, BR3.7, BR3.8): the caller's part of
// each organizer in one month, from the Ledger's share inputs (the rule of each expense, BR3.1)
// and the IncomeSplit's own share (the situation of BR3.2, already in its order). Every sum is in
// integers; a sum outside the safe integer range is OVERFLOW, never a rounded number (NFR3.24).
import type { MySplitShareV1 } from "@/income-split/contracts/income-split-port.v1";
import type { MonthRef, ShareInputV2 } from "@/ledger/contracts/ledger-port.v2";
import type { PartialItemV1 } from "@/personal-balance/contracts/personal-balance-port.v1";
import { addCents, sumCents } from "@/shared-kernel/money";
import { distributeShare } from "./distribute-share";

/** A computation that may leave the safe integer range (NFR3.24). */
export type Computed<T> = { ok: true; value: T } | { ok: false; error: "OVERFLOW" };

export const overflowed = { ok: false, error: "OVERFLOW" } as const;

/** How the quota of the organizer's split expenses was decided in the month. */
export type QuotaSource = MySplitShareV1["status"] | "personal" | "unknown";

export interface OrganizerMonthShare {
  organizerId: string;
  month: MonthRef;
  organizerKind: "personal" | "shared";
  /** BR3.3: an organizer the caller left, up to the exit month. */
  left: boolean;
  quotaSource: QuotaSource;
  /** The expenses that count whole (rule "full"). */
  wholeCents: number;
  /** The split amount of each category of an active organizer (rule "split"). */
  splitByCategory: { categoryId: string; splitCents: number }[];
  splitTotalCents: number;
  /** The caller's quota of the split expenses (BR3.2). */
  quotaCents: number;
  /** wholeCents + quotaCents (BR3.8). */
  myShareCents: number;
  /**
   * Per category: whole + distributed quota (BR3.6). categoryId null on the "Divisão congelada"
   * row (BR3.7) and, for an organizer she left, on its single row (BR5.3).
   */
  byCategory: { categoryId: string | null; myShareCents: number }[];
  /** split-waiting or left-unsettled of this organizer and month (BR4.3, BR3.3). */
  partial: PartialItemV1[];
}

function sumByCategory(rows: readonly ShareInputV2[]): Computed<Map<string | null, number>> {
  const sums = new Map<string | null, number>();
  for (const row of rows) {
    const next = addCents(sums.get(row.categoryId) ?? 0, row.amountCents);
    if (!next.ok) return overflowed;
    sums.set(row.categoryId, next.cents);
  }
  return { ok: true, value: sums };
}

/** BR3.2, BR3.3: the quota and the partial item of one organizer and month. */
function quotaOf(
  share: MySplitShareV1 | undefined,
  kind: "personal" | "shared",
  splitTotalCents: number,
): { source: QuotaSource; quotaCents: number; partial: PartialItemV1["reason"] | null } {
  if (kind === "personal") return { source: "personal", quotaCents: 0, partial: null };
  const hasSplit = splitTotalCents > 0;
  if (!share) {
    // No answer for a month with split expenses (a date before the organizer existed): the quota
    // does not count and the month is flagged, never silently complete.
    return { source: "unknown", quotaCents: 0, partial: hasSplit ? "split-waiting" : null };
  }
  switch (share.status) {
    case "frozen":
    case "complete":
      return { source: share.status, quotaCents: share.shareCents, partial: null };
    case "no-split":
      return { source: "no-split", quotaCents: splitTotalCents, partial: null };
    case "waiting":
      return {
        source: "waiting",
        quotaCents: 0,
        partial: share.hasSplitExpenses || hasSplit ? "split-waiting" : null,
      };
    case "left-unsettled":
      return {
        source: "left-unsettled",
        quotaCents: 0,
        partial: hasSplit ? "left-unsettled" : null,
      };
  }
}

/**
 * The caller's part of every organizer in `month`. `inputs` and `shares` may hold other months;
 * only `month` is read. An organizer appears when it has share inputs or a share in the month.
 */
export function organizerShares(
  month: MonthRef,
  inputs: readonly ShareInputV2[],
  shares: readonly MySplitShareV1[],
): Computed<OrganizerMonthShare[]> {
  const monthInputs = inputs.filter((i) => i.month === month);
  const monthShares = shares.filter((s) => s.month === month);
  const ids = [
    ...new Set([
      ...monthInputs.map((i) => i.organizerId),
      ...monthShares.map((s) => s.organizerId),
    ]),
  ].sort();
  const result: OrganizerMonthShare[] = [];
  for (const organizerId of ids) {
    const rows = monthInputs.filter((i) => i.organizerId === organizerId);
    const share = monthShares.find((s) => s.organizerId === organizerId);
    const kind = rows[0]?.organizerKind ?? "shared";
    const left = rows.some((r) => r.leftOrganizer) || share?.left === true;

    const whole = sumByCategory(rows.filter((r) => r.rule === "full"));
    const split = sumByCategory(rows.filter((r) => r.rule === "split"));
    if (!whole.ok || !split.ok) return overflowed;
    const wholeTotal = sumCents([...whole.value.values()]);
    const splitTotal = sumCents([...split.value.values()]);
    if (!wholeTotal.ok || !splitTotal.ok) return overflowed;

    const quota = quotaOf(share, kind, splitTotal.cents);
    const myShare = addCents(wholeTotal.cents, quota.quotaCents);
    if (!myShare.ok) return overflowed;

    const splitByCategory = [...split.value]
      .filter((entry): entry is [string, number] => entry[0] !== null)
      .map(([categoryId, splitCents]) => ({ categoryId, splitCents }));

    let byCategory: OrganizerMonthShare["byCategory"];
    if (left) {
      byCategory = myShare.cents > 0 ? [{ categoryId: null, myShareCents: myShare.cents }] : [];
    } else {
      const distributed = distributeShare(quota.quotaCents, splitByCategory);
      const perCategory = new Map<string | null, number>(whole.value);
      for (const c of distributed.byCategory) {
        const next = addCents(perCategory.get(c.categoryId) ?? 0, c.myShareCents);
        if (!next.ok) return overflowed;
        perCategory.set(c.categoryId, next.cents);
      }
      if (distributed.frozenOrphanCents > 0) {
        const next = addCents(perCategory.get(null) ?? 0, distributed.frozenOrphanCents);
        if (!next.ok) return overflowed;
        perCategory.set(null, next.cents);
      }
      byCategory = [...perCategory]
        .filter(([, cents]) => cents > 0)
        .map(([categoryId, myShareCents]) => ({ categoryId, myShareCents }));
    }

    result.push({
      organizerId,
      month,
      organizerKind: kind,
      left,
      quotaSource: quota.source,
      wholeCents: wholeTotal.cents,
      splitByCategory,
      splitTotalCents: splitTotal.cents,
      quotaCents: quota.quotaCents,
      myShareCents: myShare.cents,
      byCategory,
      partial: quota.partial ? [{ organizerId, month, reason: quota.partial }] : [],
    });
  }
  return { ok: true, value: result };
}

/** BR3.8: the caller's part of the month's expenses, over every organizer. */
export function myExpensesOf(shares: readonly OrganizerMonthShare[]): Computed<number> {
  const total = sumCents(shares.map((s) => s.myShareCents));
  return total.ok ? { ok: true, value: total.cents } : overflowed;
}
