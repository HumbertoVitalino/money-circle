// Ledger infrastructure: InstallmentPurchase repository over `app.installment_purchase` and its
// installments in `app.transaction`, inside the person's transaction (RLS: active members read,
// change and delete; a purchase is inserted only by its author with an active card she uses: her
// own or, since intent 261206 U5, one shared with her, NFR2.34).
// The installments are written only by app.write_installments, which computes the months and
// amounts from the purchase and copies its author (BR17.2, BR17.3, BR15.9) and, since intent
// 261206 U3, its "de quem é" with the confirmation (BR5.1). The writes the database may refuse
// run in a savepoint and are translated (NFR7.14).
import { and, asc, eq, sql } from "drizzle-orm";
import type {
  ConfirmationStatus,
  Ownership,
  OwnershipChoice,
} from "@/ledger/domain/ownership-kinds";
import type { PersonTx } from "@/platform/db/person-transaction";
import { installmentPurchase, transaction } from "@/platform/db/schema";
import { refusalsTranslated } from "./ledger-errors";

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
  /** U3: copied, with the confirmation, to every installment (BR5.1). */
  ownership: Ownership | null;
  ownerMembershipId: string | null;
  confirmationStatus: ConfirmationStatus | null;
  confirmationAnsweredAt: string | null;
  confirmationRevision: number;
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
  /** Used for the first month the caller previews; the trigger writes the stored one (U5). */
  closingDayUsed: number;
  idempotencyKey: string;
  /** U3 (BR1.1): null in Pessoal. */
  ownership?: OwnershipChoice | null;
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
  /** U3: changed only when given; app.write_installments copies it. */
  ownership?: OwnershipChoice;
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
   * U3 (BR5.3, BR5.4): "de quem é" of the purchase and of all its installments, which keep their
   * ids; the trigger decides each one's confirmation. False when no row was visible to change.
   */
  setOwnership(purchaseId: string, choice: OwnershipChoice): Promise<boolean>;
}

/** U3: the columns of a write; the confirmation is never sent (BR2.6). */
function ownershipValues(choice: OwnershipChoice | null) {
  return {
    ownership: choice?.ownership ?? null,
    ownerMembershipId: choice?.ownership === "member" ? choice.ownerMembershipId : null,
  };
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
  ownership: installmentPurchase.ownership,
  ownerMembershipId: installmentPurchase.ownerMembershipId,
  confirmationStatus: installmentPurchase.confirmationStatus,
  confirmationAnsweredAt: installmentPurchase.confirmationAnsweredAt,
  confirmationRevision: installmentPurchase.confirmationRevision,
};

export function createInstallmentPurchaseRepository(tx: PersonTx): InstallmentPurchaseRepository {
  const repository: InstallmentPurchaseRepository = {
    async insertIdempotent(input) {
      const rows = await refusalsTranslated(tx, (sp) =>
        sp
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
            // Intent 261206, U5 (NFR2.34): app.installment_purchase_card_guard writes the closing
            // day of the card the caller uses; nothing is sent.
            closingDayUsed: sql`null`,
            idempotencyKey: input.idempotencyKey,
            ...ownershipValues(input.ownership ?? null),
          })
          .onConflictDoNothing({
            target: [installmentPurchase.authorMembershipId, installmentPurchase.idempotencyKey],
          })
          .returning(columns),
      );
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
      const rows = await refusalsTranslated(tx, (sp) =>
        sp
          .update(installmentPurchase)
          .set({
            totalAmountCents: changes.totalAmountCents,
            installmentCount: changes.installmentCount,
            purchasedOn: changes.purchasedOn,
            firstInstallmentMonth: changes.firstInstallmentMonth,
            categoryId: changes.categoryId,
            description: changes.description,
            // U5 (NFR2.34): only the card; the trigger writes its closing day.
            ...(changes.card ? { cardId: changes.card.cardId } : {}),
            ...(changes.ownership !== undefined ? ownershipValues(changes.ownership) : {}),
          })
          .where(eq(installmentPurchase.id, purchaseId))
          .returning({ purchaseId: installmentPurchase.id }),
      );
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

    async setOwnership(purchaseId, choice) {
      return refusalsTranslated(tx, async (sp) => {
        const rows = await sp
          .update(installmentPurchase)
          .set(ownershipValues(choice))
          .where(eq(installmentPurchase.id, purchaseId))
          .returning({ purchaseId: installmentPurchase.id });
        if (rows.length === 0) return false;
        await sp
          .update(transaction)
          .set(ownershipValues(choice))
          .where(eq(transaction.installmentPurchaseId, purchaseId));
        return true;
      });
    },
  };
  return repository;
}
