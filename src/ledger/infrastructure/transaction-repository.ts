// Ledger infrastructure: Transaction repository over `app.transaction`, inside the person's
// transaction (RLS: active members read, change and delete; the author of a direct insert is the
// caller's own active membership). U4 adds the description, the date and the kind, the reads by
// id, the changes, the sums and the export, and the marks "recorrente" and "n/N" (BR14.8). U5
// adds the first and last month of the export and the totals per organizer (BR19.7, BR19.8). U6
// adds the split mark, written and read with each row, and the month's sum of split expenses
// (BR20.7, BR20.8).
import { and, asc, count, eq, gte, inArray, lt, type SQL, sql } from "drizzle-orm";
import type { SplitMode } from "@/ledger/domain/transaction-rules";
import type { PersonTx } from "@/platform/db/person-transaction";
import { installmentPurchase, transaction } from "@/platform/db/schema";

export type TransactionKind = "expense" | "income";

export interface TransactionRecord {
  transactionId: string;
  organizerId: string;
  kind: TransactionKind;
  amountCents: number;
  categoryId: string;
  occurredOn: string; // YYYY-MM-DD
  description: string | null;
  authorMembershipId: string;
  /** Empty only in the occurrences and installments the database writes (BR14.7). */
  idempotencyKey: string | null;
  createdAt: string; // timestamptz as text, microseconds kept
  /** U4: the series of an occurrence and its month (BR15.1). */
  recurringSeriesId: string | null;
  occurrenceMonth: string | null;
  /** U4: the purchase of an installment, its number and the purchase's count ("n/N"). */
  installmentPurchaseId: string | null;
  installmentNumber: number | null;
  installmentCount: number | null;
  /** U6 (BR20.7): "split" or "individual" on an expense of a shared organizer; else null. */
  splitMode: SplitMode | null;
}

export interface NewTransaction {
  transactionId: string;
  organizerId: string;
  kind: TransactionKind;
  amountCents: number;
  categoryId: string;
  occurredOn: string;
  authorMembershipId: string;
  idempotencyKey: string;
  /** U4 (BR14.3). */
  description?: string | null;
  /** U4: the first occurrence of a new series (BR15.1). */
  recurringSeriesId?: string | null;
  occurrenceMonth?: string | null;
  /** U6 (BR20.7). */
  splitMode?: SplitMode | null;
}

/** The fields any active member may change (BR14.5, security-design.md). */
export interface TransactionChanges {
  amountCents: number;
  categoryId: string;
  occurredOn: string;
  description: string | null;
  /** U6 (BR20.7): changed only when given. */
  splitMode?: SplitMode | null;
}

/** Position after which the next page starts (the last row of the previous page). */
export interface ListPosition {
  occurredOn: string;
  createdAt: string;
  transactionId: string;
}

export interface PeriodInput {
  organizerId: string;
  fromDate: string;
  toDate: string;
}

export interface KindTotals {
  incomeCents: number;
  expenseCents: number;
}

export interface TransactionRepository {
  /**
   * INSERT … ON CONFLICT (author_membership_id, idempotency_key) DO NOTHING RETURNING.
   * Returns the new row, or null when the key was already used; the transaction stays valid.
   */
  insertIdempotent(input: NewTransaction): Promise<TransactionRecord | null>;
  findByIdempotencyKey(
    authorMembershipId: string,
    idempotencyKey: string,
  ): Promise<TransactionRecord | null>;
  /** U4. The row, or null when it does not exist or the caller is not an active member. */
  findById(transactionId: string): Promise<TransactionRecord | null>;
  /** U4. Changes the fields of BR14.5; null when no row was visible to change. */
  update(transactionId: string, changes: TransactionChanges): Promise<TransactionRecord | null>;
  /** U4. True when a visible row was deleted. */
  delete(transactionId: string): Promise<boolean>;
  /** U6 (BR20.7): changes only the mark; null when no row was visible to change. */
  setSplitMode(transactionId: string, splitMode: SplitMode): Promise<TransactionRecord | null>;
  /**
   * U6 (BR20.8, FR8.5): the sum of the expenses marked "split" of the period, through
   * transaction_organizer_list_idx.
   */
  sumSplitExpenses(input: PeriodInput): Promise<number>;
  /**
   * Transactions with occurredOn in [fromDate, toDate), most recent first
   * (occurred_on desc, created_at desc, id desc), after `position`, at most `limit` rows.
   */
  listBetween(input: {
    organizerId: string;
    fromDate: string;
    toDate: string;
    position: ListPosition | null;
    limit: number;
  }): Promise<TransactionRecord[]>;
  /**
   * How many transactions of a kind each category has in the organizer, counting only those
   * authored by the given membership, over the whole history (BR7.2).
   */
  countByCategory(input: {
    organizerId: string;
    authorMembershipId: string;
    kind: TransactionKind;
  }): Promise<{ categoryId: string; uses: number }[]>;
  /** U3. How many transactions the organizer has, for the delete confirmation (BR12.1). */
  countOrganizerTransactions(organizerId: string): Promise<number>;
  /** U4. Income and expense sums of the period (BR14.9, NFR1.15). */
  sumByKind(input: PeriodInput): Promise<KindTotals>;
  /** U4. Expense sums per category of the period, archived categories included (BR14.9). */
  sumExpensesByCategory(input: PeriodInput): Promise<{ categoryId: string; totalCents: number }[]>;
  /** U4. Income and expense sums per month of the period; months without rows are left out. */
  sumByMonth(input: PeriodInput): Promise<({ month: string } & KindTotals)[]>;
  /** U4. Every transaction of the organizers in the period, oldest first, with the marks. */
  listForExport(input: {
    organizerIds: string[];
    fromDate: string;
    toDate: string;
  }): Promise<TransactionRecord[]>;
  /**
   * U5. The oldest and the newest occurredOn of the organizers' transactions, or null when they
   * have none (BR19.8, NFR10.12): one index probe at each end of each organizer.
   */
  findMonthRange(organizerIds: string[]): Promise<DateRange | null>;
  /**
   * U5. Income and expense sums of each organizer with transactions in [fromDate, toDate), in one
   * grouped query (BR19.7, NFR10.13); organizers without rows are left out.
   */
  sumByOrganizer(
    organizerIds: string[],
    fromDate: string,
    toDate: string,
  ): Promise<({ organizerId: string } & KindTotals)[]>;
}

/** U5. The first and the last civil date with a transaction ("YYYY-MM-DD"). */
export interface DateRange {
  firstDate: string;
  lastDate: string;
}

const ownColumns = {
  transactionId: transaction.id,
  organizerId: transaction.organizerId,
  kind: transaction.kind,
  amountCents: transaction.amountCents,
  categoryId: transaction.categoryId,
  occurredOn: transaction.occurredOn,
  description: transaction.description,
  authorMembershipId: transaction.authorMembershipId,
  idempotencyKey: transaction.idempotencyKey,
  createdAt: transaction.createdAt,
  recurringSeriesId: transaction.recurringSeriesId,
  occurrenceMonth: transaction.occurrenceMonth,
  installmentPurchaseId: transaction.installmentPurchaseId,
  installmentNumber: transaction.installmentNumber,
  splitMode: transaction.splitMode,
};

/** The row's own columns plus the purchase's count, for the "n/N" mark (BR14.8). */
const columns = { ...ownColumns, installmentCount: installmentPurchase.installmentCount };

const amountSum = (kind: TransactionKind) =>
  sql<number>`coalesce(sum(${transaction.amountCents}) filter (where ${transaction.kind} = ${kind}), 0)`.mapWith(
    Number,
  );

function selectWithMarks(tx: PersonTx) {
  return tx
    .select(columns)
    .from(transaction)
    .leftJoin(installmentPurchase, eq(installmentPurchase.id, transaction.installmentPurchaseId));
}

type OwnRow = Omit<TransactionRecord, "installmentCount">;

/**
 * The "n/N" count of the installments of a page, read by primary key after the page, so the
 * month list itself stays a query of the transaction table alone (NFR1.14).
 */
async function withInstallmentCounts(tx: PersonTx, rows: OwnRow[]): Promise<TransactionRecord[]> {
  const ids = [
    ...new Set(rows.map((r) => r.installmentPurchaseId).filter((id): id is string => id !== null)),
  ];
  const counts = new Map<string, number>();
  if (ids.length > 0) {
    const found = await tx
      .select({ id: installmentPurchase.id, count: installmentPurchase.installmentCount })
      .from(installmentPurchase)
      .where(inArray(installmentPurchase.id, ids));
    for (const row of found) counts.set(row.id, row.count);
  }
  return rows.map((row) => ({
    ...row,
    installmentCount: row.installmentPurchaseId
      ? (counts.get(row.installmentPurchaseId) ?? null)
      : null,
  }));
}

export function createTransactionRepository(tx: PersonTx): TransactionRepository {
  const repository: TransactionRepository = {
    async insertIdempotent(input) {
      const rows = await tx
        .insert(transaction)
        .values({
          id: input.transactionId,
          organizerId: input.organizerId,
          kind: input.kind,
          amountCents: input.amountCents,
          categoryId: input.categoryId,
          occurredOn: input.occurredOn,
          description: input.description ?? null,
          authorMembershipId: input.authorMembershipId,
          idempotencyKey: input.idempotencyKey,
          recurringSeriesId: input.recurringSeriesId ?? null,
          occurrenceMonth: input.occurrenceMonth ?? null,
          splitMode: input.splitMode ?? null,
        })
        .onConflictDoNothing({
          target: [transaction.authorMembershipId, transaction.idempotencyKey],
        })
        .returning(ownColumns);
      const row = rows[0];
      return row ? { ...row, installmentCount: null } : null;
    },

    async findByIdempotencyKey(authorMembershipId, idempotencyKey) {
      const rows = await selectWithMarks(tx)
        .where(
          and(
            eq(transaction.authorMembershipId, authorMembershipId),
            eq(transaction.idempotencyKey, idempotencyKey),
          ),
        )
        .limit(1);
      return rows[0] ?? null;
    },

    async findById(transactionId) {
      const rows = await selectWithMarks(tx).where(eq(transaction.id, transactionId)).limit(1);
      return rows[0] ?? null;
    },

    async update(transactionId, changes) {
      const rows = await tx
        .update(transaction)
        .set({
          amountCents: changes.amountCents,
          categoryId: changes.categoryId,
          occurredOn: changes.occurredOn,
          description: changes.description,
          ...(changes.splitMode !== undefined ? { splitMode: changes.splitMode } : {}),
        })
        .where(eq(transaction.id, transactionId))
        .returning({ transactionId: transaction.id });
      if (rows.length === 0) return null;
      return repository.findById(transactionId);
    },

    async setSplitMode(transactionId, splitMode) {
      const rows = await tx
        .update(transaction)
        .set({ splitMode })
        .where(eq(transaction.id, transactionId))
        .returning({ transactionId: transaction.id });
      if (rows.length === 0) return null;
      return repository.findById(transactionId);
    },

    async sumSplitExpenses(input) {
      const rows = await buildSplitExpensesQuery(tx, input);
      return rows[0]?.totalCents ?? 0;
    },

    async delete(transactionId) {
      const rows = await tx
        .delete(transaction)
        .where(eq(transaction.id, transactionId))
        .returning({ transactionId: transaction.id });
      return rows.length > 0;
    },

    async listBetween(input) {
      return withInstallmentCounts(tx, await buildListBetweenQuery(tx, input));
    },

    async countByCategory(input) {
      return buildUsageQuery(tx, input);
    },

    async countOrganizerTransactions(organizerId) {
      // Answered by transaction_organizer_list_idx, whose first column is the organizer.
      const rows = await tx
        .select({ total: count() })
        .from(transaction)
        .where(eq(transaction.organizerId, organizerId));
      return rows[0]?.total ?? 0;
    },

    async sumByKind(input) {
      const rows = await buildSumByKindQuery(tx, input);
      return rows[0] ?? { incomeCents: 0, expenseCents: 0 };
    },

    async sumExpensesByCategory(input) {
      return tx
        .select({
          categoryId: transaction.categoryId,
          totalCents: sql<number>`sum(${transaction.amountCents})`.mapWith(Number),
        })
        .from(transaction)
        .where(and(inPeriod(input), eq(transaction.kind, "expense")))
        .groupBy(transaction.categoryId)
        .orderBy(sql`sum(${transaction.amountCents}) desc`, asc(transaction.categoryId));
    },

    async sumByMonth(input) {
      return buildSumByMonthQuery(tx, input);
    },

    async listForExport({ organizerIds, fromDate, toDate }) {
      if (organizerIds.length === 0) return [];
      return selectWithMarks(tx)
        .where(
          and(
            inArray(transaction.organizerId, organizerIds),
            gte(transaction.occurredOn, fromDate),
            lt(transaction.occurredOn, toDate),
          ),
        )
        .orderBy(
          asc(transaction.organizerId),
          asc(transaction.occurredOn),
          asc(transaction.createdAt),
          asc(transaction.id),
        );
    },

    async findMonthRange(organizerIds) {
      if (organizerIds.length === 0) return null;
      const rows = await tx.execute<{ first: string | null; last: string | null }>(
        buildMonthRangeQuery(organizerIds),
      );
      const row = rows[0];
      return row?.first && row.last ? { firstDate: row.first, lastDate: row.last } : null;
    },

    async sumByOrganizer(organizerIds, fromDate, toDate) {
      if (organizerIds.length === 0) return [];
      return buildSumByOrganizerQuery(tx, { organizerIds, fromDate, toDate });
    },
  };
  return repository;
}

/**
 * U5 (BR19.8, NFR10.12): the first and the last date of the organizers' transactions. Each end is
 * one probe of transaction_organizer_list_idx per organizer (`organizer_id`, `occurred_on desc
 * nulls last`): the newest row by a forward scan, the oldest by a backward one, whose order is
 * `asc nulls first`. Exported so the integration test can EXPLAIN the very same SQL.
 */
export function buildMonthRangeQuery(organizerIds: string[]): SQL {
  const ids = sql.join(
    organizerIds.map((id) => sql`${id}::uuid`),
    sql`, `,
  );
  return sql`
    select to_char(min(oldest.occurred_on), 'YYYY-MM-DD') as first,
           to_char(max(newest.occurred_on), 'YYYY-MM-DD') as last
    from unnest(array[${ids}]) as wanted(organizer_id)
    left join lateral (
      select t.occurred_on from app.transaction t
      where t.organizer_id = wanted.organizer_id
      order by t.occurred_on asc nulls first
      limit 1
    ) oldest on true
    left join lateral (
      select t.occurred_on from app.transaction t
      where t.organizer_id = wanted.organizer_id
      order by t.occurred_on desc nulls last
      limit 1
    ) newest on true`;
}

/**
 * U5 (BR19.7, NFR10.13): the totals of every organizer of the switcher in one grouped query
 * through transaction_organizer_list_idx; exported for the EXPLAIN test.
 */
export function buildSumByOrganizerQuery(
  tx: PersonTx,
  input: { organizerIds: string[]; fromDate: string; toDate: string },
) {
  return tx
    .select({
      organizerId: transaction.organizerId,
      incomeCents: amountSum("income"),
      expenseCents: amountSum("expense"),
    })
    .from(transaction)
    .where(
      and(
        inArray(transaction.organizerId, input.organizerIds),
        gte(transaction.occurredOn, input.fromDate),
        lt(transaction.occurredOn, input.toDate),
      ),
    )
    .groupBy(transaction.organizerId);
}

function inPeriod({ organizerId, fromDate, toDate }: PeriodInput) {
  return and(
    eq(transaction.organizerId, organizerId),
    gte(transaction.occurredOn, fromDate),
    lt(transaction.occurredOn, toDate),
  );
}

/**
 * The totals of a month, aggregated in the database through transaction_organizer_list_idx
 * (NFR1.15); exported so the integration test can EXPLAIN the very same SQL.
 */
export function buildSumByKindQuery(tx: PersonTx, input: PeriodInput) {
  return tx
    .select({ incomeCents: amountSum("income"), expenseCents: amountSum("expense") })
    .from(transaction)
    .where(inPeriod(input));
}

/**
 * U6 (BR20.8): the sum of the split expenses of a period, through transaction_organizer_list_idx
 * (NFR10.14); exported for the EXPLAIN test.
 */
export function buildSplitExpensesQuery(tx: PersonTx, input: PeriodInput) {
  return tx
    .select({
      totalCents: sql<number>`coalesce(sum(${transaction.amountCents}), 0)`.mapWith(Number),
    })
    .from(transaction)
    .where(
      and(inPeriod(input), eq(transaction.kind, "expense"), eq(transaction.splitMode, "split")),
    );
}

/** The totals per month, in one grouped query (NFR1.15); exported for the EXPLAIN test. */
export function buildSumByMonthQuery(tx: PersonTx, input: PeriodInput) {
  const month = sql<string>`to_char(${transaction.occurredOn}, 'YYYY-MM')`;
  return tx
    .select({ month, incomeCents: amountSum("income"), expenseCents: amountSum("expense") })
    .from(transaction)
    .where(inPeriod(input))
    .groupBy(month)
    .orderBy(month);
}

/**
 * The usage count, answered by transaction_category_usage_idx alone (NFR1.5, NFR10.5);
 * exported so the integration test can EXPLAIN the very same SQL.
 */
export function buildUsageQuery(
  tx: PersonTx,
  input: Parameters<TransactionRepository["countByCategory"]>[0],
) {
  return tx
    .select({ categoryId: transaction.categoryId, uses: count() })
    .from(transaction)
    .where(
      and(
        eq(transaction.organizerId, input.organizerId),
        eq(transaction.authorMembershipId, input.authorMembershipId),
        eq(transaction.kind, input.kind),
      ),
    )
    .groupBy(transaction.categoryId);
}

/** The month-list query; exported so the integration test can EXPLAIN the very same SQL. */
export function buildListBetweenQuery(
  tx: PersonTx,
  input: Parameters<TransactionRepository["listBetween"]>[0],
) {
  const { organizerId, fromDate, toDate, position, limit } = input;
  const after = position
    ? sql`(${transaction.occurredOn}, ${transaction.createdAt}, ${transaction.id}) < (${position.occurredOn}::date, ${position.createdAt}::timestamptz, ${position.transactionId}::uuid)`
    : undefined;
  return (
    tx
      .select(ownColumns)
      .from(transaction)
      .where(
        and(
          eq(transaction.organizerId, organizerId),
          gte(transaction.occurredOn, fromDate),
          lt(transaction.occurredOn, toDate),
          after,
        ),
      )
      // Same order and null placement as transaction_organizer_list_idx (NFR1.4, NFR10.3).
      .orderBy(
        sql`${transaction.occurredOn} desc nulls last`,
        sql`${transaction.createdAt} desc nulls last`,
        sql`${transaction.id} desc nulls last`,
      )
      .limit(limit)
  );
}
