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
import { fail, ok, validation } from "@/shared-kernel/result";

/** Intent 261206, U1 (BR4.1): organizers hold only expenses. */
export type TransactionKind = "expense";

/** U6 (BR20.7): an expense of a shared organizer is "dividida" or "individual". */
export type SplitMode = "split" | "individual";

/**
 * U6, BR20.7, FR8.4: the mark of a transaction. An expense of a shared organizer is "split" by
 * default and its author may choose "individual"; incomes and Pessoal have no mark, and asking
 * for one there is refused. The quick record shows the choice only with 2 or more active members
 * (BR20.1), but the default applies in every shared organizer, so the expenses written while a
 * shared organizer had one member count as split once someone joins (as the migration did with
 * the expenses written before U6).
 */
export function resolveSplitMode(input: {
  kind: TransactionKind;
  organizerKind: "personal" | "shared";
  requested?: unknown;
}): Result<SplitMode | null> {
  const asked = input.requested ?? null;
  if (input.kind !== "expense" || input.organizerKind !== "shared") {
    return asked === null ? ok(null) : validation("splitMode", "splitMode.notAllowed");
  }
  if (asked === null) return ok("split");
  return asked === "split" || asked === "individual"
    ? ok(asked)
    : validation("splitMode", "splitMode.invalid");
}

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
      (existing.description ?? null) === requested.description)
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
