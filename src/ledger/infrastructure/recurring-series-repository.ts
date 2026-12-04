// Ledger infrastructure: RecurringSeries repository over `app.recurring_series` and its
// occurrences in `app.transaction`, inside the person's transaction (RLS: active members read,
// change and delete; a series is inserted only with the caller's own membership as author). The
// missing occurrences are written only by app.ensure_series_month, which copies the series'
// author (BR15.6, BR15.9) and, since U6, its split mark (BR20.7, AC2.9.3).
import { and, asc, eq, gte, isNull, lt, or, sql } from "drizzle-orm";
import type { SplitMode } from "@/ledger/domain/transaction-rules";
import type { PersonTx } from "@/platform/db/person-transaction";
import { recurringSeries, transaction } from "@/platform/db/schema";
import type { TransactionKind } from "./transaction-repository";

export interface RecurringSeriesRecord {
  seriesId: string;
  organizerId: string;
  kind: TransactionKind;
  amountCents: number;
  categoryId: string;
  description: string | null;
  dayOfMonth: number;
  startMonth: string;
  endMonth: string | null;
  lastMaterializedMonth: string;
  authorMembershipId: string;
  idempotencyKey: string | null;
  createdAt: string;
  /** U6 (BR20.7): copied to every occurrence. */
  splitMode: SplitMode | null;
}

export interface NewSeries {
  seriesId: string;
  organizerId: string;
  kind: TransactionKind;
  amountCents: number;
  categoryId: string;
  description: string | null;
  dayOfMonth: number;
  /** Also the last written month: the recorded transaction is its first occurrence (BR15.1). */
  startMonth: string;
  authorMembershipId: string;
  idempotencyKey: string;
  /** U6 (BR20.7). */
  splitMode?: SplitMode | null;
}

/** What "este e os próximos" changes in the series and its occurrences (BR15.4). */
export interface SeriesValues {
  amountCents: number;
  categoryId: string;
  description: string | null;
  dayOfMonth: number;
  /** U6 (BR20.7): changed only when given. */
  splitMode?: SplitMode | null;
}

export interface RecurringSeriesRepository {
  /** INSERT … ON CONFLICT (author, key) DO NOTHING RETURNING; null when the key was used. */
  insertIdempotent(input: NewSeries): Promise<RecurringSeriesRecord | null>;
  findByIdempotencyKey(
    authorMembershipId: string,
    idempotencyKey: string,
  ): Promise<RecurringSeriesRecord | null>;
  findById(seriesId: string): Promise<RecurringSeriesRecord | null>;
  /** F5: the series without an end, or ending after `currentMonth`, oldest first. */
  listActive(organizerId: string, currentMonth: string): Promise<RecurringSeriesRecord[]>;
  /** BR15.4: the series' values from now on; false when no row was visible. */
  update(seriesId: string, values: SeriesValues): Promise<boolean>;
  /** BR15.5: `month` becomes the first month in which the series no longer appears. */
  end(seriesId: string, month: string): Promise<boolean>;
  /** BR15.5: deletes the occurrences of `month` and after; answers how many. */
  deleteOccurrencesFrom(seriesId: string, month: string): Promise<number>;
  /**
   * BR15.4: gives the occurrences of `month` and after the new values, each on the series' day
   * in its month (or the last day of shorter months); answers how many.
   */
  updateOccurrencesFrom(seriesId: string, month: string, values: SeriesValues): Promise<number>;
  /** BR14.4, BR15.5: the series with all its occurrences; false when no row was visible. */
  deleteWithOccurrences(seriesId: string): Promise<boolean>;
  /** NFR1.13: the cheap check before app.ensure_series_month. */
  hasSeriesBehind(organizerId: string, month: string): Promise<boolean>;
  /** BR15.6: app.ensure_series_month; answers how many occurrences were written. */
  ensureMonth(organizerId: string, month: string): Promise<number>;
}

const columns = {
  seriesId: recurringSeries.id,
  organizerId: recurringSeries.organizerId,
  kind: recurringSeries.kind,
  amountCents: recurringSeries.amountCents,
  categoryId: recurringSeries.categoryId,
  description: recurringSeries.description,
  dayOfMonth: recurringSeries.dayOfMonth,
  startMonth: recurringSeries.startMonth,
  endMonth: recurringSeries.endMonth,
  lastMaterializedMonth: recurringSeries.lastMaterializedMonth,
  authorMembershipId: recurringSeries.authorMembershipId,
  idempotencyKey: recurringSeries.idempotencyKey,
  createdAt: recurringSeries.createdAt,
  splitMode: recurringSeries.splitMode,
};

/** The split mark, set only when the caller gives it (U6). */
const splitModeOf = (values: { splitMode?: SplitMode | null }) =>
  values.splitMode !== undefined ? { splitMode: values.splitMode } : {};

export function createRecurringSeriesRepository(tx: PersonTx): RecurringSeriesRepository {
  return {
    async insertIdempotent(input) {
      const rows = await tx
        .insert(recurringSeries)
        .values({
          id: input.seriesId,
          organizerId: input.organizerId,
          kind: input.kind,
          amountCents: input.amountCents,
          categoryId: input.categoryId,
          description: input.description,
          dayOfMonth: input.dayOfMonth,
          startMonth: input.startMonth,
          lastMaterializedMonth: input.startMonth,
          authorMembershipId: input.authorMembershipId,
          idempotencyKey: input.idempotencyKey,
          splitMode: input.splitMode ?? null,
        })
        .onConflictDoNothing({
          target: [recurringSeries.authorMembershipId, recurringSeries.idempotencyKey],
        })
        .returning(columns);
      return rows[0] ?? null;
    },

    async findByIdempotencyKey(authorMembershipId, idempotencyKey) {
      const rows = await tx
        .select(columns)
        .from(recurringSeries)
        .where(
          and(
            eq(recurringSeries.authorMembershipId, authorMembershipId),
            eq(recurringSeries.idempotencyKey, idempotencyKey),
          ),
        )
        .limit(1);
      return rows[0] ?? null;
    },

    async findById(seriesId) {
      const rows = await tx
        .select(columns)
        .from(recurringSeries)
        .where(eq(recurringSeries.id, seriesId))
        .limit(1);
      return rows[0] ?? null;
    },

    async listActive(organizerId, currentMonth) {
      return tx
        .select(columns)
        .from(recurringSeries)
        .where(
          and(
            eq(recurringSeries.organizerId, organizerId),
            or(
              isNull(recurringSeries.endMonth),
              sql`${recurringSeries.endMonth} > ${currentMonth}`,
            ),
          ),
        )
        .orderBy(asc(recurringSeries.startMonth), asc(recurringSeries.createdAt));
    },

    async update(seriesId, values) {
      const rows = await tx
        .update(recurringSeries)
        .set({
          amountCents: values.amountCents,
          categoryId: values.categoryId,
          description: values.description,
          dayOfMonth: values.dayOfMonth,
          ...splitModeOf(values),
        })
        .where(eq(recurringSeries.id, seriesId))
        .returning({ seriesId: recurringSeries.id });
      return rows.length > 0;
    },

    async end(seriesId, month) {
      const rows = await tx
        .update(recurringSeries)
        .set({ endMonth: month })
        .where(eq(recurringSeries.id, seriesId))
        .returning({ seriesId: recurringSeries.id });
      return rows.length > 0;
    },

    async deleteOccurrencesFrom(seriesId, month) {
      const rows = await tx
        .delete(transaction)
        .where(
          and(eq(transaction.recurringSeriesId, seriesId), gte(transaction.occurrenceMonth, month)),
        )
        .returning({ transactionId: transaction.id });
      return rows.length;
    },

    async updateOccurrencesFrom(seriesId, month, values) {
      // The day of each occurrence in its own month, or the last day of shorter months (BR15.2).
      const occurredOn = sql<string>`make_date(
        extract(year from to_date(${transaction.occurrenceMonth} || '-01', 'YYYY-MM-DD'))::integer,
        extract(month from to_date(${transaction.occurrenceMonth} || '-01', 'YYYY-MM-DD'))::integer,
        least(${values.dayOfMonth}::integer, extract(day from (
          to_date(${transaction.occurrenceMonth} || '-01', 'YYYY-MM-DD')
          + interval '1 month' - interval '1 day'))::integer))`;
      const rows = await tx
        .update(transaction)
        .set({
          amountCents: values.amountCents,
          categoryId: values.categoryId,
          description: values.description,
          occurredOn,
          ...splitModeOf(values),
        })
        .where(
          and(eq(transaction.recurringSeriesId, seriesId), gte(transaction.occurrenceMonth, month)),
        )
        .returning({ transactionId: transaction.id });
      return rows.length;
    },

    async deleteWithOccurrences(seriesId) {
      await tx.delete(transaction).where(eq(transaction.recurringSeriesId, seriesId));
      const rows = await tx
        .delete(recurringSeries)
        .where(eq(recurringSeries.id, seriesId))
        .returning({ seriesId: recurringSeries.id });
      return rows.length > 0;
    },

    async hasSeriesBehind(organizerId, month) {
      const rows = await buildSeriesBehindQuery(tx, organizerId, month);
      return rows.length > 0;
    },

    async ensureMonth(organizerId, month) {
      const rows = await tx.execute<{ count: number }>(
        sql`select app.ensure_series_month(${organizerId}::uuid, ${month}) as count`,
      );
      return Number(rows[0]?.count ?? 0);
    },
  };
}

/**
 * "Is any series of the organizer behind the month?", answered by
 * recurring_series_organizer_last_idx (NFR1.13, NFR10.9); exported for the EXPLAIN test.
 */
export function buildSeriesBehindQuery(tx: PersonTx, organizerId: string, month: string) {
  return tx
    .select({ seriesId: recurringSeries.id })
    .from(recurringSeries)
    .where(
      and(
        eq(recurringSeries.organizerId, organizerId),
        lt(recurringSeries.lastMaterializedMonth, month),
      ),
    )
    .limit(1);
}
