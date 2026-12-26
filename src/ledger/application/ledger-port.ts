// Ledger application: LedgerPortV2 (contract 2 of intent 261206), bound to the caller. The V2 is
// the V1 of the first delivery without incomes (U1): `kind` left the views, the totals carry only
// expenses and getCategoryUsage has no kind.
// listMonthExpenses: most recent first, 50 per page, by opaque cursor (BR4.8, NFR1.4), with the
//   marks "recorrente" and "n/N" (BR14.8) and the split mark (BR20.7).
// getCategoryUsage: the caller's own uses of each category (BR7.2).
// countOrganizerTransactions: for the delete confirmation (BR12.1).
// ensureMonth, the month totals, the totals per category and per month, the export and the split
//   expenses (BR14.9, BR15.6, BR15.8, BR20.8). Every read of a period ensures its month first.
// The first and last month of the export and the totals of many organizers in one grouped query,
//   each checking the caller's active membership of every id (BR19.7, BR19.8).
// Intent 261206, U3: the views carry "de quem é" (contract 2); the totals leave out pending and
//   refused expenses (BR7.2) and the split sum counts only "split" (BR7.1). New: the caller's
//   share inputs of every organizer where she is active (BR7.4) and the two lists of pending and
//   refused expenses (BR7.5, NFR1.22), which read only her own active memberships.
// Intent 261206, U4: the share inputs come from app.my_share_inputs (with the organizers the
//   caller left, never ensured); listMyMonthExpenses lists the month of every active organizer
//   (BR5.4); the totals of many organizers carry what stayed out of them (BR7.4).
// Intent 261206, U7: the views carry the "Pago com", masked for the reader (NFR2.50), and
//   getBenefitUsage reads the month's use of one of her benefits (BR1.7).
import type { LedgerPortV2, MonthTotalsV2 } from "@/ledger/contracts/ledger-port.v2";
import { decodeCursor, encodeCursor, MONTH_PAGE_SIZE } from "@/ledger/domain/transaction-rules";
import type { RecurringSeriesRepository } from "@/ledger/infrastructure/recurring-series-repository";
import type { TransactionRepository } from "@/ledger/infrastructure/transaction-repository";
import type { OrganizersPortU1 } from "@/organizers/application/organizers-port";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import {
  isMonthRef,
  monthBounds,
  monthDistance,
  monthOf,
  monthOfDate,
  monthRange,
} from "@/shared-kernel/month-ref";
import { isUuid, notFound, ok, validation } from "@/shared-kernel/result";
import { toExpenseView } from "./record-transaction";

export type LedgerPortU2 = Pick<LedgerPortV2, "listMonthExpenses" | "getCategoryUsage">;
export type LedgerPortU3 = LedgerPortU2 & Pick<LedgerPortV2, "countOrganizerTransactions">;

/** The longest range of getMonthlyTotals and of the export: 10 years of months. */
export const MAX_RANGE_MONTHS = 120;

/** A `month.ensure` that wrote more occurrences than this is logged as a warning. */
export const ENSURE_WARN_THRESHOLD = 500;

export interface LedgerPortDeps {
  /** U5 adds listMyOrganizers, to check many organizers at once. */
  organizers: Pick<OrganizersPortU1, "requireActiveMembership" | "listMyOrganizers">;
  transactions: TransactionRepository;
  /** U4. Without it the organizer is read as having no recurring series. */
  series?: RecurringSeriesRepository;
  now?: () => Date;
  /** U4. Called after app.ensure_series_month ran, with what it wrote (month.ensure, NFR13.11). */
  onEnsured?: (written: number, durationMs: number) => void;
}

export function createLedgerPort(deps: LedgerPortDeps): LedgerPortV2 {
  const now = deps.now ?? (() => new Date());

  async function member(organizerId: string): Promise<Result<void>> {
    const membership = await deps.organizers.requireActiveMembership(organizerId);
    return membership.ok ? ok(undefined) : membership;
  }

  /** BR15.6: the cheap check first; the restricted function only when a series is behind. */
  async function ensure(organizerId: string, month: string): Promise<void> {
    if (!deps.series || !(await deps.series.hasSeriesBehind(organizerId, month))) return;
    const started = performance.now();
    const written = await deps.series.ensureMonth(organizerId, month);
    deps.onEnsured?.(written, performance.now() - started);
  }

  function checkedRange(from: string, to: string): Result<{ fromDate: string; toDate: string }> {
    if (!isMonthRef(from) || !isMonthRef(to)) return validation("month", "month.invalid");
    const distance = monthDistance(from, to);
    if (distance < 0) return validation("month", "range.inverted");
    if (distance >= MAX_RANGE_MONTHS) return validation("month", "range.tooLong");
    return ok({ fromDate: monthBounds(from).fromDate, toDate: monthBounds(to).toDate });
  }

  return {
    async ensureMonth(organizerId, month) {
      const allowed = await member(organizerId);
      if (!allowed.ok) return allowed;
      if (!isMonthRef(month)) return validation("month", "month.invalid");
      await ensure(organizerId, month);
      return ok(undefined);
    },

    async countOrganizerTransactions(organizerId) {
      const allowed = await member(organizerId);
      if (!allowed.ok) return allowed;
      return ok({ count: await deps.transactions.countOrganizerTransactions(organizerId) });
    },

    async getCategoryUsage(organizerId) {
      const membership = await deps.organizers.requireActiveMembership(organizerId);
      if (!membership.ok) return membership;
      return ok(
        await deps.transactions.countByCategory({
          organizerId,
          authorMembershipId: membership.value.membershipId,
        }),
      );
    },

    async listMonthExpenses(organizerId, month, page) {
      const allowed = await member(organizerId);
      if (!allowed.ok) return allowed;
      if (!isMonthRef(month)) return validation("month", "month.invalid");

      let position = null;
      if (page.cursor !== undefined) {
        position = decodeCursor(page.cursor);
        if (!position) return validation("cursor", "cursor.invalid");
      }

      const limit = Math.min(page.limit, MONTH_PAGE_SIZE);
      const { fromDate, toDate } = monthBounds(month);
      const rows = await deps.transactions.listBetween({
        organizerId,
        fromDate,
        toDate,
        position,
        limit: limit + 1,
      });
      const items = rows.slice(0, limit);
      const last = items.at(-1);
      const nextCursor =
        rows.length > limit && last
          ? encodeCursor({
              occurredOn: last.occurredOn,
              createdAt: last.createdAt,
              transactionId: last.transactionId,
            })
          : null;
      return ok({ items: items.map(toExpenseView), nextCursor });
    },

    async getMonthTotals(organizerId, month) {
      const allowed = await member(organizerId);
      if (!allowed.ok) return allowed;
      if (!isMonthRef(month)) return validation("month", "month.invalid");
      await ensure(organizerId, month);
      return ok(await deps.transactions.sumByKind({ organizerId, ...monthBounds(month) }));
    },

    async getMonthExpensesByCategory(organizerId, month) {
      const allowed = await member(organizerId);
      if (!allowed.ok) return allowed;
      if (!isMonthRef(month)) return validation("month", "month.invalid");
      await ensure(organizerId, month);
      return ok(
        await deps.transactions.sumExpensesByCategory({ organizerId, ...monthBounds(month) }),
      );
    },

    async getMonthlyTotals(organizerId, from, to) {
      const allowed = await member(organizerId);
      if (!allowed.ok) return allowed;
      const range = checkedRange(from, to);
      if (!range.ok) return range;
      await ensure(organizerId, to);
      const sums = await deps.transactions.sumByMonth({ organizerId, ...range.value });
      const byMonth = new Map<string, MonthTotalsV2>(
        sums.map((s) => [s.month, { expenseCents: s.expenseCents }]),
      );
      return ok(
        monthRange(from, to).map((month) => ({
          month,
          ...(byMonth.get(month) ?? { expenseCents: 0 }),
        })),
      );
    },

    async listExpensesForExport(organizerIds, from, to) {
      const ids = [...new Set(organizerIds)];
      for (const organizerId of ids) {
        const allowed = await member(organizerId);
        if (!allowed.ok) return allowed;
      }
      const range = checkedRange(from, to);
      if (!range.ok) return range;
      // BR15.8: each series up to the current month; future months never enter.
      const current = monthOf(now());
      for (const organizerId of ids) await ensure(organizerId, current);
      const rows = await deps.transactions.listForExport({ organizerIds: ids, ...range.value });
      // U5 (NFR2.37): the card's name only when the exporter reads the card.
      return ok(rows.map((row) => ({ ...toExpenseView(row), cardName: row.cardName })));
    },

    async getSplitExpensesTotal(organizerId, month) {
      const allowed = await member(organizerId);
      if (!allowed.ok) return allowed;
      if (!isMonthRef(month)) return validation("month", "month.invalid");
      // U6 (BR20.8, FR8.5): the expenses marked "split", after the month is ensured, so the
      // occurrences of the series are in it.
      await ensure(organizerId, month);
      return ok({
        totalCents: await deps.transactions.sumSplitExpenses({
          organizerId,
          ...monthBounds(month),
        }),
      });
    },

    async getTransactionMonthRange(organizerIds) {
      const ids = [...new Set(organizerIds)];
      const allowed = await membersOfAll(ids);
      if (!allowed.ok) return allowed;
      const range = await deps.transactions.findMonthRange(ids);
      return ok(
        range ? { first: monthOfDate(range.firstDate), last: monthOfDate(range.lastDate) } : null,
      );
    },

    async getMyShareInputs(from, to) {
      const range = checkedRange(from, to);
      if (!range.ok) return range;
      const ensured = await ensureMine(to);
      if (!ensured.ok) return ensured;
      // Intent 261206, U4: the sums come from app.my_share_inputs, which also answers the
      // organizers the caller left up to the exit month (BR3.3); those are never ensured above,
      // since she no longer reads their series.
      const rows = await deps.transactions.shareInputs(from, to);
      return ok(rows);
    },

    async listMyMonthExpenses(month) {
      if (!isMonthRef(month)) return validation("month", "month.invalid");
      const ensured = await ensureMine(month);
      if (!ensured.ok) return ensured;
      const { fromDate, toDate } = monthBounds(month);
      const rows = await deps.transactions.listMyMonthExpenses(fromDate, toDate);
      return ok(rows.map(toExpenseView));
    },

    async listMyPendingConfirmations() {
      return ok((await deps.transactions.listMyPending()).map(toExpenseView));
    },

    async listMyRefusedExpenses() {
      return ok((await deps.transactions.listMyRefused()).map(toExpenseView));
    },

    async getBenefitUsage(benefitId, month) {
      // Intent 261206, U7 (BR1.7, NFR2.47): the month is ensured first, so the occurrences of
      // the series paid with the benefit are counted; a benefit not hers answers nothing.
      if (!isUuid(benefitId)) return validation("benefitId", "benefit.invalid");
      if (!isMonthRef(month)) return validation("month", "month.invalid");
      const ensured = await ensureMine(month);
      if (!ensured.ok) return ensured;
      return ok(await deps.transactions.benefitUsage(benefitId, month));
    },

    async getMonthTotalsByOrganizer(organizerIds, month) {
      const ids = [...new Set(organizerIds)];
      const allowed = await membersOfAll(ids);
      if (!allowed.ok) return allowed;
      if (!isMonthRef(month)) return validation("month", "month.invalid");
      if (ids.length === 0) return ok([]);
      for (const organizerId of ids) await ensure(organizerId, month);
      const { fromDate, toDate } = monthBounds(month);
      const sums = await deps.transactions.sumByOrganizer(ids, fromDate, toDate);
      const byOrganizer = new Map(sums.map((s) => [s.organizerId, s]));
      return ok(
        ids.map((organizerId) => ({
          organizerId,
          expenseCents: byOrganizer.get(organizerId)?.expenseCents ?? 0,
          // Intent 261206, U4 (BR7.4): pending and refused, summed in the same query.
          outsideTotalCents: byOrganizer.get(organizerId)?.outsideTotalCents ?? 0,
        })),
      );
    },
  };

  /**
   * Contract 2: the occurrences of every series of the caller's active organizers up to `to`
   * exist before a read across them. One query finds the organizers with a series behind,
   * instead of one per organizer (NFR1.23).
   */
  async function ensureMine(to: string): Promise<Result<void>> {
    const series = deps.series;
    if (!series) return ok(undefined);
    const mine = await deps.organizers.listMyOrganizers();
    if (!mine.ok) return mine;
    const ids = mine.value.map((o) => o.organizerId);
    for (const organizerId of await series.organizersWithSeriesBehind(ids, to)) {
      const started = performance.now();
      const written = await series.ensureMonth(organizerId, to);
      deps.onEnsured?.(written, performance.now() - started);
    }
    return ok(undefined);
  }

  /**
   * NOT_FOUND unless the caller is an active member of every organizer (FR6.8). Many ids are
   * checked against one read of her organizers, so the switcher's 20 cost one query (NFR10.13).
   */
  async function membersOfAll(organizerIds: string[]): Promise<Result<void>> {
    if (organizerIds.length <= 1) {
      for (const organizerId of organizerIds) {
        const allowed = await member(organizerId);
        if (!allowed.ok) return allowed;
      }
      return ok(undefined);
    }
    const mine = await deps.organizers.listMyOrganizers();
    if (!mine.ok) return mine;
    const active = new Set(mine.value.map((o) => o.organizerId));
    return organizerIds.every((id) => active.has(id)) ? ok(undefined) : notFound();
  }
}
