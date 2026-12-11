// Ledger domain: amount, idempotency and month list rules (BR4.1, BR4.6, BR4.8); U4 adds the
// kind, the date, the description, the undo window and the resend comparison with the new
// fields (BR14.1–BR14.4, BR14.7).
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { MAX_TRANSACTION_CENTS, Money } from "@/shared-kernel/money";
import {
  addMonths,
  type CivilDate,
  dateInMonth,
  dayOfDate,
  isCivilDate,
  monthOfDate,
} from "@/shared-kernel/month-ref";
import { fail, isUuid, ok, validation } from "@/shared-kernel/result";

/** Intent 261206, U1 (BR4.1): organizers hold only expenses. */
export type TransactionKind = "expense";

// Intent 261206, U3: the split mark of U6 (resolveSplitMode) gave way to "de quem é", in
// ownership.ts (resolveOwnership).

/** Page size of the month list (BR4.8, NFR1.4). */
export const MONTH_PAGE_SIZE = 50;

/** BR14.3: the longest description. */
export const MAX_DESCRIPTION_LENGTH = 140;

/** BR14.4: undo works for 10 s on the server, covering the network over the 5 s of the toast. */
export const UNDO_WINDOW_MS = 10_000;

/** BR14.2: how far ahead a typed date goes, and how far back a recurring transaction starts. */
export const DATE_WINDOW_MONTHS = 12;

/**
 * BR4.1, BR4.2, AC1.5.2 (intent 261206, U1): only "Saída" (expense). An income is refused with
 * VALIDATION before it reaches the database, whose check also refuses it.
 */
export function validateKind(kind: unknown): Result<TransactionKind> {
  if (kind === "expense") return ok(kind);
  return validation("kind", kind === "income" ? "kind.expenseOnly" : "kind.invalid");
}

/** The same day `months` months away, on the last day of shorter months. */
export function shiftCivilDate(date: CivilDate, months: number): CivilDate {
  return dateInMonth(addMonths(monthOfDate(date), months), dayOfDate(date));
}

/**
 * BR14.2: a typed date goes up to 12 months after today; a recurring transaction starts at most
 * 12 months before today. The dates the system computes (occurrences, installments) are not
 * checked here.
 */
export function validateOccurredOn(
  date: unknown,
  today: CivilDate,
  options: { recurring?: boolean } = {},
): Result<CivilDate> {
  if (!isCivilDate(date)) return validation("occurredOn", "date.invalid");
  if (date > shiftCivilDate(today, DATE_WINDOW_MONTHS)) {
    return validation("occurredOn", "date.tooFar");
  }
  if (options.recurring && date < shiftCivilDate(today, -DATE_WINDOW_MONTHS)) {
    return validation("occurredOn", "date.recurringTooOld");
  }
  return ok(date);
}

/**
 * Intent 261209 (FR3.5): the date the quick record starts with when the Início shows a month after
 * today's: the same day in that month, or its last day when the month is shorter, never past the
 * window of BR14.2. Null for the current month or a past one, where it starts with today.
 */
export function defaultDateInMonth(month: string, today: CivilDate): CivilDate | null {
  if (month <= monthOfDate(today)) return null;
  const date = dateInMonth(month, dayOfDate(today));
  const latest = shiftCivilDate(today, DATE_WINDOW_MONTHS);
  return date > latest ? latest : date;
}

/**
 * BR14.3: trimmed at both ends, without line breaks, up to 140 characters; empty becomes absent.
 */
export function normalizeDescription(text: unknown): Result<string | null> {
  if (text === undefined || text === null) return ok(null);
  if (typeof text !== "string") return validation("description", "description.invalid");
  const flat = text.replace(/[\r\n]+/g, " ").trim();
  if (flat.length === 0) return ok(null);
  if ([...flat].length > MAX_DESCRIPTION_LENGTH) {
    return validation("description", "description.tooLong");
  }
  return ok(flat);
}

/**
 * BR14.4, NFR9.19: only the author undoes, and only up to 10 s after the record was written on
 * the server; after that the correction is through the edit screen.
 */
export function checkUndo(
  record: { authorMembershipId: string; createdAt: string },
  callerMembershipId: string,
  now: Date,
): Result<void> {
  if (record.authorMembershipId !== callerMembershipId) {
    return fail("FORBIDDEN", "undo.notAuthor");
  }
  const elapsed = now.getTime() - Date.parse(record.createdAt);
  if (Number.isNaN(elapsed) || elapsed > UNDO_WINDOW_MS) {
    return fail("VALIDATION", "undo.expired");
  }
  return ok(undefined);
}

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
  /** U4: compared only when the request names it (BR14.7). */
  occurredOn?: string;
  description?: string | null;
  /** Intent 261206, U5: compared only when the request names it (null is "sem cartão"). */
  cardId?: string | null;
}

/**
 * Intent 261206, U5 (BR3.3, BR3.4; Q1): the month an expense counts in, the invoice month of a
 * card purchase, else the month of its date. The database writes it (counting_month, NFR2.34
 * (7)); this is the same rule for the in-memory doubles and the previews.
 */
export function countingMonthOf(occurredOn: CivilDate, invoiceMonth: string | null): string {
  return invoiceMonth ?? monthOfDate(occurredOn);
}

/**
 * Intent 261206, U5 (BR3.1): a purchase without installments may name a card; the card must be a
 * uuid (whether the caller uses it is decided by CardsPortV1 and again by the database).
 */
export function validateOptionalCard(cardId: unknown): Result<string | null> {
  if (cardId === undefined || cardId === null || cardId === "") return ok(null);
  return isUuid(cardId) ? ok(cardId.toLowerCase()) : validation("cardId", "card.invalid");
}

/** Intent 261206, U7 (BR2.1): the reason of a "Pago com" that cannot be used, never saying why. */
export const PAID_WITH_NOT_USABLE = "benefit.notUsable";

/**
 * Intent 261206, U7 (BR2.1, BR2.2, BR2.4; contract 14): the "Pago com" of an expense. Absent or
 * null is "Conta ou cartão". A benefit pays only an expense "Só minha" or of Pessoal (no ownership),
 * without a card and without installments; whether the benefit is hers and active is asked of
 * BenefitsPortV1, and the database checks everything again (NFR2.46).
 */
export function validatePaidWith(input: {
  paidWithBenefitId: unknown;
  ownership: { ownership: string } | null;
  cardId: string | null;
  installments: boolean;
}): Result<string | null> {
  const raw = input.paidWithBenefitId;
  if (raw === undefined || raw === null || raw === "") return ok(null);
  return isUuid(raw) && paidWithFits(input)
    ? ok(raw.toLowerCase())
    : validation("paidWith", PAID_WITH_NOT_USABLE);
}

/** BR2.1, BR2.2: an expense a benefit may pay: "Só minha" or of Pessoal, no card, no installments. */
export function paidWithFits(input: {
  ownership: { ownership: string } | null;
  cardId: string | null;
  installments: boolean;
}): boolean {
  return (
    (input.ownership === null || input.ownership.ownership === "author") &&
    input.cardId === null &&
    !input.installments
  );
}

/**
 * BR4.6, NFR9.4, BR14.7: a repeated key with the same kind, amount, category and organizer is
 * the same record. The date and the description are compared only when the request names them:
 * the minimal path sends no date, so its retry after midnight is not a conflict, while the form
 * of U4 sends the date it chose when it opened.
 */
export function isSameRecord(existing: IdempotencyFacts, requested: IdempotencyFacts): boolean {
  return (
    existing.organizerId === requested.organizerId &&
    existing.kind === requested.kind &&
    existing.amountCents === requested.amountCents &&
    existing.categoryId === requested.categoryId &&
    (requested.occurredOn === undefined || existing.occurredOn === requested.occurredOn) &&
    (requested.description === undefined ||
      (existing.description ?? null) === requested.description) &&
    (requested.cardId === undefined || (existing.cardId ?? null) === requested.cardId)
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
