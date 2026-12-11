// Ledger infrastructure: RecurringSeries repository over `app.recurring_series` and its
// occurrences in `app.transaction`, inside the person's transaction (RLS: active members read,
// change and delete; a series is inserted only with the caller's own membership as author). The
// missing occurrences are written only by app.ensure_series_month, which copies the series'
// author (BR15.6, BR15.9) and, since intent 261206 U3, its "de quem é" with the confirmation
// (BR5.1). The writes the database may refuse run in a savepoint and are translated (NFR7.14).
// Intent 261206, U7 (contract 14; BR2.4, NFR3.53): the "Pago com" of the series,
// `paid_with_benefit_id`, written only when given and copied to the occurrences of "este e os
// próximos"; app.ensure_series_month copies it to each new month. The record keeps the raw id: it
// stays inside the Ledger, which compares it with the author's choice and never shows it.
import { and, asc, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm";
import type {
  ConfirmationStatus,
  Ownership,
  OwnershipChoice,
} from "@/ledger/domain/ownership-kinds";
import type { PersonTx } from "@/platform/db/person-transaction";
import { recurringSeries, transaction } from "@/platform/db/schema";
import { refusalsTranslated } from "./ledger-errors";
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
  /** U3: copied, with the confirmation, to every occurrence (BR5.1). */
  ownership: Ownership | null;
  ownerMembershipId: string | null;
  confirmationStatus: ConfirmationStatus | null;
  confirmationAnsweredAt: string | null;
  confirmationRevision: number;
  /** Intent 261206, U7 (BR2.4): the benefit the series is paid with; null with Conta ou cartão. */
  paidWithBenefitId: string | null;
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
  /** U3 (BR1.1): null in Pessoal. */
  ownership?: OwnershipChoice | null;
  /** Intent 261206, U7 (BR2.4): checked by the trigger (NFR2.46). */
  paidWithBenefitId?: string | null;
}

/** What "este e os próximos" changes in the series and its occurrences (BR15.4). */
export interface SeriesValues {
  amountCents: number;
  categoryId: string;
  description: string | null;
  dayOfMonth: number;
  /** U3 (BR5.3): changed only when given. */
  ownership?: OwnershipChoice;
  /** Intent 261206, U7 (BR2.4, NFR3.54): changed only when given; null takes the mark out. */
  paidWithBenefitId?: string | null;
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
  /** U3 (BR5.3, BR5.4): only "de quem é" of the series; false when no row was visible. */
  setOwnership(seriesId: string, choice: OwnershipChoice): Promise<boolean>;
  /** U3 (BR5.3, BR5.4): "de quem é" of the occurrences of `month` and after; answers how many. */
  setOccurrencesOwnershipFrom(
    seriesId: string,
    month: string,
    choice: OwnershipChoice,
  ): Promise<number>;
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
  /**
   * Intent 261206, U3 (NFR1.23): the same check for many organizers in one query; answers the
   * organizers with a series behind the month.
   */
  organizersWithSeriesBehind(organizerIds: string[], month: string): Promise<string[]>;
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
  ownership: recurringSeries.ownership,
  ownerMembershipId: recurringSeries.ownerMembershipId,
  confirmationStatus: recurringSeries.confirmationStatus,
  confirmationAnsweredAt: recurringSeries.confirmationAnsweredAt,
  confirmationRevision: recurringSeries.confirmationRevision,
  paidWithBenefitId: recurringSeries.paidWithBenefitId,
};

/** U3: the columns of a write; the confirmation is never sent (BR2.6). */
function ownershipValues(choice: OwnershipChoice | null) {
  return {
    ownership: choice?.ownership ?? null,
    ownerMembershipId: choice?.ownership === "member" ? choice.ownerMembershipId : null,
  };
}

/** "De quem é", set only when the caller gives it. */
const ownershipOf = (values: { ownership?: OwnershipChoice }) =>
  values.ownership !== undefined ? ownershipValues(values.ownership) : {};

/** Intent 261206, U7 (NFR3.54): the "Pago com", set only when the caller gives it. */
const paidWithOf = (values: { paidWithBenefitId?: string | null }) =>
  values.paidWithBenefitId !== undefined ? { paidWithBenefitId: values.paidWithBenefitId } : {};

export function createRecurringSeriesRepository(tx: PersonTx): RecurringSeriesRepository {
  return {
    async insertIdempotent(input) {
      const rows = await refusalsTranslated(tx, (sp) =>
        sp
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
            ...ownershipValues(input.ownership ?? null),
            paidWithBenefitId: input.paidWithBenefitId ?? null,
          })
          .onConflictDoNothing({
            target: [recurringSeries.authorMembershipId, recurringSeries.idempotencyKey],
          })
          .returning(columns),
      );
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
      const rows = await refusalsTranslated(tx, (sp) =>
        sp
          .update(recurringSeries)
          .set({
            amountCents: values.amountCents,
            categoryId: values.categoryId,
            description: values.description,
            dayOfMonth: values.dayOfMonth,
            ...ownershipOf(values),
            ...paidWithOf(values),
          })
          .where(eq(recurringSeries.id, seriesId))
          .returning({ seriesId: recurringSeries.id }),
      );
      return rows.length > 0;
    },

    async setOwnership(seriesId, choice) {
      const rows = await refusalsTranslated(tx, (sp) =>
        sp
          .update(recurringSeries)
          .set(ownershipValues(choice))
          .where(eq(recurringSeries.id, seriesId))
          .returning({ seriesId: recurringSeries.id }),
      );
      return rows.length > 0;
    },

    async setOccurrencesOwnershipFrom(seriesId, month, choice) {
      const rows = await refusalsTranslated(tx, (sp) =>
        sp
          .update(transaction)
          .set(ownershipValues(choice))
          .where(
            and(
              eq(transaction.recurringSeriesId, seriesId),
              gte(transaction.occurrenceMonth, month),
            ),
          )
          .returning({ transactionId: transaction.id }),
      );
      return rows.length;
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
      const rows = await refusalsTranslated(tx, (sp) =>
        sp
          .update(transaction)
          .set({
            amountCents: values.amountCents,
            categoryId: values.categoryId,
            description: values.description,
            occurredOn,
            ...ownershipOf(values),
            ...paidWithOf(values),
          })
          .where(
            and(
              eq(transaction.recurringSeriesId, seriesId),
              gte(transaction.occurrenceMonth, month),
            ),
          )
          .returning({ transactionId: transaction.id }),
      );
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

    async organizersWithSeriesBehind(organizerIds, month) {
      if (organizerIds.length === 0) return [];
      const rows = await tx
        .selectDistinct({ organizerId: recurringSeries.organizerId })
        .from(recurringSeries)
        .where(
          and(
            inArray(recurringSeries.organizerId, organizerIds),
            lt(recurringSeries.lastMaterializedMonth, month),
          ),
        );
      return rows.map((row) => row.organizerId);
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
