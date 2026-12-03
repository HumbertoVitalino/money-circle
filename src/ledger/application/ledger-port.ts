// Ledger application: LedgerPortV1 (contract 3), bound to the caller.
// U1: listMonthTransactions, most recent first, 50 per page, by opaque cursor (BR4.8, NFR1.4),
//     with the marks "recorrente" and "n/N" since U4 (BR14.8).
// U2: getCategoryUsage, the caller's own uses of each category (BR7.2).
// U3: countOrganizerTransactions, for the delete confirmation (BR12.1).
// U4: ensureMonth, the month totals, the totals per category and per month, the export and the
//     split expenses (BR14.9, BR15.6, BR15.8). Every read of a period ensures its month first.
// U5: the first and last month of the export and the totals of many organizers in one grouped
//     query, each checking the caller's active membership of every id (BR19.7, BR19.8).
// U6: getSplitExpensesTotal sums the expenses marked "split" (BR20.7, BR20.8); the list carries
//     the mark in TransactionViewV1.splitMode.
import type { LedgerPortV1, MonthTotalsV1 } from "@/ledger/contracts/ledger-port.v1";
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
import { notFound, ok, validation } from "@/shared-kernel/result";
import { toTransactionView } from "./record-transaction";

export type LedgerPortU2 = Pick<LedgerPortV1, "listMonthTransactions" | "getCategoryUsage">;
export type LedgerPortU3 = LedgerPortU2 & Pick<LedgerPortV1, "countOrganizerTransactions">;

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

export function createLedgerPort(deps: LedgerPortDeps): LedgerPortV1 {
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

    async getCategoryUsage(organizerId, kind) {
      const membership = await deps.organizers.requireActiveMembership(organizerId);
      if (!membership.ok) return membership;
      return ok(
        await deps.transactions.countByCategory({
          organizerId,
          authorMembershipId: membership.value.membershipId,
          kind,
        }),
      );
    },

    async listMonthTransactions(organizerId, month, page) {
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
      return ok({ items: items.map(toTransactionView), nextCursor });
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
      const byMonth = new Map<string, MonthTotalsV1>(
        sums.map((s) => [s.month, { incomeCents: s.incomeCents, expenseCents: s.expenseCents }]),
      );
      return ok(
        monthRange(from, to).map((month) => ({
          month,
          ...(byMonth.get(month) ?? { incomeCents: 0, expenseCents: 0 }),
        })),
      );
    },

    async listTransactionsForExport(organizerIds, from, to) {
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
      return ok(rows.map(toTransactionView));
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
        ids.map((organizerId) => {
          const found = byOrganizer.get(organizerId);
          return {
            organizerId,
            incomeCents: found?.incomeCents ?? 0,
            expenseCents: found?.expenseCents ?? 0,
          };
        }),
      );
    },
  };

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
