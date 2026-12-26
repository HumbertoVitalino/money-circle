// U3 (ADR-014): the one value domain of "de quem é" and of the confirmation. The database checks
// (src/platform/db/schema.ts and the u3 migration), the zod schemas of the server actions and the
// options of OwnershipChoice all come from these constants. This file has no imports, so the
// Drizzle schema can import it with a relative path when drizzle-kit loads it.

/** split: Dividida; author: Só de quem lançou; member: Só de [nome] (entities.md, Ownership). */
export const OWNERSHIP_KINDS = ["split", "author", "member"] as const;
export type Ownership = (typeof OWNERSHIP_KINDS)[number];

/** Filled if and only if ownership is "member"; written only by the database (BR2.6). */
export const CONFIRMATION_STATUSES = ["pending", "confirmed", "refused"] as const;
export type ConfirmationStatus = (typeof CONFIRMATION_STATUSES)[number];

/**
 * What a write sends: the choice and, only for "member", the named membership (BR1.3). The
 * confirmation is never sent; the database decides it (BR3.6).
 */
export interface OwnershipChoice {
  ownership: Ownership;
  ownerMembershipId: string | null;
}

/** The "de quem é" columns of a stored row; all null in Pessoal. */
export interface StoredOwnership {
  ownership: Ownership | null;
  ownerMembershipId: string | null;
  confirmationStatus: ConfirmationStatus | null;
  confirmationAnsweredAt: string | null;
  confirmationRevision: number;
}

/** The answers app.answer_expense_confirmation accepts (contract 12). */
export const CONFIRMATION_ANSWERS = ["confirmed", "refused"] as const;
export type ConfirmationAnswer = (typeof CONFIRMATION_ANSWERS)[number];
