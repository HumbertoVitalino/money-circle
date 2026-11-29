// Ledger infrastructure: Transaction repository over `app.transaction`, inside the person's
// transaction (RLS: active members read; the author is the caller's own active membership).
import { and, count, eq, gte, lt, sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";
import { transaction } from "@/platform/db/schema";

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
  idempotencyKey: string;
  createdAt: string; // timestamptz as text, microseconds kept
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
}

/** Position after which the next page starts (the last row of the previous page). */
export interface ListPosition {
  occurredOn: string;
  createdAt: string;
  transactionId: string;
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
}

const columns = {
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
};

export function createTransactionRepository(tx: PersonTx): TransactionRepository {
  return {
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
          description: null,
          authorMembershipId: input.authorMembershipId,
          idempotencyKey: input.idempotencyKey,
        })
        .onConflictDoNothing({
          target: [transaction.authorMembershipId, transaction.idempotencyKey],
        })
        .returning(columns);
      return rows[0] ?? null;
    },

    async findByIdempotencyKey(authorMembershipId, idempotencyKey) {
      const rows = await tx
        .select(columns)
        .from(transaction)
        .where(
          and(
            eq(transaction.authorMembershipId, authorMembershipId),
            eq(transaction.idempotencyKey, idempotencyKey),
          ),
        )
        .limit(1);
      return rows[0] ?? null;
    },

    async listBetween(input) {
      return buildListBetweenQuery(tx, input);
    },

    async countByCategory(input) {
      return buildUsageQuery(tx, input);
    },
  };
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
      .select(columns)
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
