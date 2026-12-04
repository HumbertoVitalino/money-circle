// Ledger infrastructure: InstallmentPurchase repository over `app.installment_purchase` and its
// installments in `app.transaction`, inside the person's transaction (RLS: active members read,
// change and delete; a purchase is inserted only by its author with an active card of her own).
// The installments are written only by app.write_installments, which computes the months and
// amounts from the purchase and copies its author (BR17.2, BR17.3, BR15.9) and, since U6, its
// split mark (BR20.7).
import { and, asc, eq, sql } from "drizzle-orm";
import type { SplitMode } from "@/ledger/domain/transaction-rules";
import type { PersonTx } from "@/platform/db/person-transaction";
import { installmentPurchase, transaction } from "@/platform/db/schema";

export interface InstallmentPurchaseRecord {
  purchaseId: string;
  organizerId: string;
  totalAmountCents: number;
  installmentCount: number;
  /** Opaque: the card's name never leaves the card table (NFR3.18). */
  cardId: string | null;
  purchasedOn: string;
  firstInstallmentMonth: string;
  categoryId: string;
  description: string | null;
  authorMembershipId: string;
  closingDayUsed: number;
  idempotencyKey: string;
  createdAt: string;
  /** U6 (BR20.7): copied to every installment. */
  splitMode: SplitMode | null;
}

export interface NewPurchase {
  purchaseId: string;
  organizerId: string;
  totalAmountCents: number;
  installmentCount: number;
  cardId: string;
  purchasedOn: string;
  firstInstallmentMonth: string;
  categoryId: string;
  description: string | null;
  authorMembershipId: string;
  closingDayUsed: number;
  idempotencyKey: string;
  /** U6 (BR20.7). */
  splitMode?: SplitMode | null;
}

/** What an edit may change (BR17.6); the card only by its owner. */
export interface PurchaseChanges {
  totalAmountCents: number;
  installmentCount: number;
  purchasedOn: string;
  firstInstallmentMonth: string;
  categoryId: string;
  description: string | null;
  card?: { cardId: string; closingDayUsed: number };
  /** U6 (BR20.7): changed only when given; app.write_installments copies it. */
  splitMode?: SplitMode | null;
}

export interface InstallmentView {
  transactionId: string;
  installmentNumber: number;
  amountCents: number;
  occurredOn: string;
}

export interface InstallmentPurchaseRepository {
  /** INSERT … ON CONFLICT (author, key) DO NOTHING RETURNING; null when the key was used. */
  insertIdempotent(input: NewPurchase): Promise<InstallmentPurchaseRecord | null>;
  findByIdempotencyKey(
    authorMembershipId: string,
    idempotencyKey: string,
  ): Promise<InstallmentPurchaseRecord | null>;
  findById(purchaseId: string): Promise<InstallmentPurchaseRecord | null>;
  /** BR17.6: the whole purchase, with its installments by number. */
  findWithInstallments(
    purchaseId: string,
  ): Promise<{ purchase: InstallmentPurchaseRecord; installments: InstallmentView[] } | null>;
  /** False when no row was visible to change. */
  update(purchaseId: string, changes: PurchaseChanges): Promise<boolean>;
  /** BR14.4, BR17.7: the purchase with all its installments; false when nothing was visible. */
  delete(purchaseId: string): Promise<boolean>;
  /** app.write_installments: answers how many installments were written. */
  writeInstallments(purchaseId: string): Promise<number>;
  /**
   * U6 (BR20.7): the mark of the purchase and of all its installments; false when no row was
   * visible to change.
   */
  setSplitMode(purchaseId: string, splitMode: SplitMode): Promise<boolean>;
}

const columns = {
  purchaseId: installmentPurchase.id,
  organizerId: installmentPurchase.organizerId,
  totalAmountCents: installmentPurchase.totalAmountCents,
  installmentCount: installmentPurchase.installmentCount,
  cardId: installmentPurchase.cardId,
  purchasedOn: installmentPurchase.purchasedOn,
  firstInstallmentMonth: installmentPurchase.firstInstallmentMonth,
  categoryId: installmentPurchase.categoryId,
  description: installmentPurchase.description,
  authorMembershipId: installmentPurchase.authorMembershipId,
  closingDayUsed: installmentPurchase.closingDayUsed,
  idempotencyKey: installmentPurchase.idempotencyKey,
  createdAt: installmentPurchase.createdAt,
  splitMode: installmentPurchase.splitMode,
};

export function createInstallmentPurchaseRepository(tx: PersonTx): InstallmentPurchaseRepository {
  const repository: InstallmentPurchaseRepository = {
    async insertIdempotent(input) {
      const rows = await tx
        .insert(installmentPurchase)
        .values({
          id: input.purchaseId,
          organizerId: input.organizerId,
          totalAmountCents: input.totalAmountCents,
          installmentCount: input.installmentCount,
          cardId: input.cardId,
          purchasedOn: input.purchasedOn,
          firstInstallmentMonth: input.firstInstallmentMonth,
          categoryId: input.categoryId,
          description: input.description,
          authorMembershipId: input.authorMembershipId,
          closingDayUsed: input.closingDayUsed,
          idempotencyKey: input.idempotencyKey,
          splitMode: input.splitMode ?? null,
        })
        .onConflictDoNothing({
          target: [installmentPurchase.authorMembershipId, installmentPurchase.idempotencyKey],
        })
        .returning(columns);
      return rows[0] ?? null;
    },

    async findByIdempotencyKey(authorMembershipId, idempotencyKey) {
      const rows = await tx
        .select(columns)
        .from(installmentPurchase)
        .where(
          and(
            eq(installmentPurchase.authorMembershipId, authorMembershipId),
            eq(installmentPurchase.idempotencyKey, idempotencyKey),
          ),
        )
        .limit(1);
      return rows[0] ?? null;
    },

    async findById(purchaseId) {
      const rows = await tx
        .select(columns)
        .from(installmentPurchase)
        .where(eq(installmentPurchase.id, purchaseId))
        .limit(1);
      return rows[0] ?? null;
    },

    async findWithInstallments(purchaseId) {
      const purchase = await repository.findById(purchaseId);
      if (!purchase) return null;
      const rows = await tx
        .select({
          transactionId: transaction.id,
          installmentNumber: transaction.installmentNumber,
          amountCents: transaction.amountCents,
          occurredOn: transaction.occurredOn,
        })
        .from(transaction)
        .where(eq(transaction.installmentPurchaseId, purchaseId))
        .orderBy(asc(transaction.installmentNumber));
      return {
        purchase,
        installments: rows.map((row) => ({
          ...row,
          installmentNumber: row.installmentNumber ?? 0,
        })),
      };
    },

    async update(purchaseId, changes) {
      const rows = await tx
        .update(installmentPurchase)
        .set({
          totalAmountCents: changes.totalAmountCents,
          installmentCount: changes.installmentCount,
          purchasedOn: changes.purchasedOn,
          firstInstallmentMonth: changes.firstInstallmentMonth,
          categoryId: changes.categoryId,
          description: changes.description,
          ...(changes.card
            ? { cardId: changes.card.cardId, closingDayUsed: changes.card.closingDayUsed }
            : {}),
          ...(changes.splitMode !== undefined ? { splitMode: changes.splitMode } : {}),
        })
        .where(eq(installmentPurchase.id, purchaseId))
        .returning({ purchaseId: installmentPurchase.id });
      return rows.length > 0;
    },

    async delete(purchaseId) {
      await tx.delete(transaction).where(eq(transaction.installmentPurchaseId, purchaseId));
      const rows = await tx
        .delete(installmentPurchase)
        .where(eq(installmentPurchase.id, purchaseId))
        .returning({ purchaseId: installmentPurchase.id });
      return rows.length > 0;
    },

    async writeInstallments(purchaseId) {
      const rows = await tx.execute<{ count: number }>(
        sql`select app.write_installments(${purchaseId}::uuid) as count`,
      );
      return Number(rows[0]?.count ?? 0);
    },

    async setSplitMode(purchaseId, splitMode) {
      const rows = await tx
        .update(installmentPurchase)
        .set({ splitMode })
        .where(eq(installmentPurchase.id, purchaseId))
        .returning({ purchaseId: installmentPurchase.id });
      if (rows.length === 0) return false;
      await tx
        .update(transaction)
        .set({ splitMode })
        .where(eq(transaction.installmentPurchaseId, purchaseId));
      return true;
    },
  };
  return repository;
}
