// Ledger domain: amount, idempotency and month list rules (BR4.1, BR4.6, BR4.8).
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { MAX_TRANSACTION_CENTS, Money } from "@/shared-kernel/money";
import { ok, validation } from "@/shared-kernel/result";

export type TransactionKind = "expense" | "income";

/** Page size of the month list (BR4.8, NFR1.4). */
export const MONTH_PAGE_SIZE = 50;

/** BR4.1: R$ 0,01 to R$ 9.999.999,99 in integer cents. */
export function validateAmount(amountCents: number): Result<Money> {
  if (!Number.isSafeInteger(amountCents)) return validation("amountCents", "amount.invalid");
  if (amountCents < 1) return validation("amountCents", "amount.zero");
  if (amountCents > MAX_TRANSACTION_CENTS) return validation("amountCents", "amount.max");
  return ok(Money.ofCents(amountCents));
}

export interface IdempotencyFacts {
  organizerId: string;
  kind: TransactionKind;
  amountCents: number;
  categoryId: string;
}

/**
 * BR4.6, NFR9.4: a repeated key with the same kind, amount, category and organizer is the same
 * record. The date is not compared, so a retry after midnight is not a conflict.
 */
export function isSameRecord(existing: IdempotencyFacts, requested: IdempotencyFacts): boolean {
  return (
    existing.organizerId === requested.organizerId &&
    existing.kind === requested.kind &&
    existing.amountCents === requested.amountCents &&
    existing.categoryId === requested.categoryId
  );
}

/** Position of the last row of a page: occurredOn, createdAt and id (BR4.8 order). */
export interface ListCursor {
  occurredOn: string;
  createdAt: string;
  transactionId: string;
}

const CURSOR_VERSION = 1;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(\.\d{1,6})?(Z|[+-]\d{2}(:?\d{2})?)$/;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Opaque cursor: no offset, no personal data, only the three values of the last row. */
export function encodeCursor(cursor: ListCursor): string {
  const json = JSON.stringify([
    CURSOR_VERSION,
    cursor.occurredOn,
    cursor.createdAt,
    cursor.transactionId,
  ]);
  return btoa(json).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeCursor(value: string): ListCursor | null {
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const parsed: unknown = JSON.parse(atob(base64));
    if (!Array.isArray(parsed) || parsed.length !== 4 || parsed[0] !== CURSOR_VERSION) return null;
    const [, occurredOn, createdAt, transactionId] = parsed as unknown[];
    if (
      typeof occurredOn !== "string" ||
      !DATE.test(occurredOn) ||
      typeof createdAt !== "string" ||
      !TIMESTAMP.test(createdAt) ||
      typeof transactionId !== "string" ||
      !ID.test(transactionId)
    ) {
      return null;
    }
    return { occurredOn, createdAt, transactionId };
  } catch {
    return null;
  }
}
