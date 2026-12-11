// IncomeSplit application: IncomeSplitPortV1 (contract 3 of intent 261206, U4), bound to the caller.
// It answers only the caller's own share of each month of her shared organizers, for the
// PersonalBalance and the Pendências, and never an income value (ADR-016; NFR2.25):
// - getMyShares reads app.my_month_splits (her active shared organizers) and
//   app.my_left_month_splits (the organizers she left, up to the exit month), always both, one
//   call each whatever the number of months and organizers (NFR1.34, NFR2.24). The status comes
//   from the database already in the order of BR3.2 (frozen, no-split, waiting, complete); this
//   module only renames it (NFR3.28).
// - listWaitingSplits keeps the waiting months that wait for the caller herself (BR6.3): the
//   current month always, a past one only with a split expense.
// The series of her active organizers are ensured up to `to` before the read, so the split totals
// see the same occurrences as the Ledger's share inputs (contract 2).
import type {
  IncomeSplitPortV1,
  MySplitShareV1,
  WaitingSplitV1,
} from "@/income-split/contracts/income-split-port.v1";
import type {
  MyLeftMonthSplitRow,
  MyMonthSplitRow,
  SplitRepository,
} from "@/income-split/infrastructure/split-repository";
import type { MonthRef } from "@/ledger/contracts/ledger-port.v2";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isMonthRef, monthDistance, monthOf } from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";

/** The longest range read at once: 10 years of months, as the Ledger's and PersonalIncome's. */
export const MAX_SHARE_RANGE_MONTHS = 120;

export interface IncomeSplitPortDeps {
  split: Pick<SplitRepository, "myMonthSplits" | "myLeftMonthSplits">;
  /**
   * Ensures the occurrences of every series of the caller's active organizers up to `month`
   * (one query finds the organizers behind; the composition binds it to the Ledger's series).
   * Absent in the unit tests, whose doubles have no series behind.
   */
  ensureMonths?: (month: MonthRef) => Promise<void>;
  now?: () => Date;
}

function checkedRange(from: unknown, to: unknown): Result<void> {
  if (!isMonthRef(from) || !isMonthRef(to)) return validation("month", "month.invalid");
  const distance = monthDistance(from, to);
  if (distance < 0) return validation("month", "range.inverted");
  if (distance >= MAX_SHARE_RANGE_MONTHS) return validation("month", "range.tooLong");
  return ok(undefined);
}

/** One month of an active shared organizer, as the port shows it. */
export function shareOfActive(row: MyMonthSplitRow): MySplitShareV1 {
  const base = { organizerId: row.organizerId, month: row.month, left: false as const };
  switch (row.status) {
    case "waiting":
      return {
        ...base,
        status: "waiting",
        hasSplitExpenses: row.hasSplitExpenses,
        missingMembers: row.missing.map((m) => ({
          label: m.label,
          reason: m.reason,
          isCaller: m.isCaller,
        })),
      };
    case "no-split":
      return { ...base, status: "no-split", hasSplitExpenses: row.hasSplitExpenses };
    default:
      return {
        ...base,
        status: row.status,
        proportionBasisPoints: row.proportionBasisPoints,
        shareCents: row.shareCents,
        hasSplitExpenses: row.hasSplitExpenses,
      };
  }
}

/**
 * One month of an organizer the caller left (BR3.3). A frozen month counts its stored share; the
 * organizer's expenses are no longer read by her, so whether it had split expenses is not known
 * here and is answered false (the frozen quota counts either way).
 */
export function shareOfLeft(row: MyLeftMonthSplitRow): MySplitShareV1 {
  const base = { organizerId: row.organizerId, month: row.month, left: true as const };
  if (row.status === "not-frozen") return { ...base, status: "left-unsettled" };
  return {
    ...base,
    status: "frozen",
    proportionBasisPoints: row.proportionBasisPoints,
    shareCents: row.shareCents,
    hasSplitExpenses: false,
  };
}

const byOrganizerAndMonth = (a: MySplitShareV1, b: MySplitShareV1) =>
  a.organizerId === b.organizerId
    ? a.month < b.month
      ? -1
      : a.month > b.month
        ? 1
        : 0
    : a.organizerId < b.organizerId
      ? -1
      : 1;

export function createIncomeSplitPort(deps: IncomeSplitPortDeps): IncomeSplitPortV1 {
  const now = deps.now ?? (() => new Date());

  async function readActive(from: MonthRef, to: MonthRef): Promise<MySplitShareV1[]> {
    await deps.ensureMonths?.(to);
    return (await deps.split.myMonthSplits(from, to)).map(shareOfActive);
  }

  return {
    async getMyShares(from, to) {
      const range = checkedRange(from, to);
      if (!range.ok) return range;
      const [active, left] = await Promise.all([
        readActive(from, to),
        deps.split.myLeftMonthSplits(from, to),
      ]);
      return ok([...active, ...left.map(shareOfLeft)].sort(byOrganizerAndMonth));
    },

    async listWaitingSplits(from, to) {
      const range = checkedRange(from, to);
      if (!range.ok) return range;
      const currentMonth = monthOf(now());
      const waiting = (await readActive(from, to)).filter(
        (share): share is WaitingSplitV1 =>
          share.status === "waiting" &&
          share.missingMembers.some((m) => m.isCaller) &&
          (share.month === currentMonth || share.hasSplitExpenses),
      );
      return ok(waiting.sort(byOrganizerAndMonth));
    },
  };
}
