// Cards infrastructure, intent 261206 U5 (NFR7.25): the translation of the database refusals of
// the Cards functions at the entry point of the repositories. 42501 and P0002 are NOT_FOUND (a
// card, share or record the caller may not see is never revealed, BR1.3); 23505 is CONFLICT (a
// share already open, an answer that lost a race, BR2.2, NFR3.38); 22023 is VALIDATION, with the
// reason read from the message token (`idempotency.mismatch`, NFR3.37; `date.future`). Anything
// else, P0003 included (the invoice that does not add up, NFR3.34), is not translated: it goes up
// as it is, so the handler records it as `unexpected`.
import { sqlStateOf, unwrapDriverError } from "@/platform/db/errors";
import type { PersonTx } from "@/platform/db/person-transaction";
import type { DomainErrorV1 } from "@/shared-kernel/contracts/result.v1";

export const CARD_NOT_FOUND = "card.not_found";
export const CARD_CONFLICT = "card.conflict";
export const CARD_INVALID = "card.invalid";
export const IDEMPOTENCY_MISMATCH = "idempotency.mismatch";
export const DATE_FUTURE = "date.future";

/** SQLSTATE of app.card_invoice when the total does not match its parts (NFR3.34). */
export const INVOICE_SUM_MISMATCH_SQLSTATE = "P0003";

/** A refusal of the database, translated to the Result of contract 7. */
export class CardsRefusedError extends Error {
  override readonly name = "CardsRefusedError";
  constructor(readonly error: DomainErrorV1) {
    super(error.reason);
  }
}

function messageOf(error: unknown): string {
  const inner = unwrapDriverError(error);
  if (typeof inner !== "object" || inner === null) return "";
  const message = (inner as { message?: unknown }).message;
  return typeof message === "string" ? message : "";
}

/** The DomainError of a database refusal, or null when the error is not one. */
export function cardsErrorOf(error: unknown): DomainErrorV1 | null {
  switch (sqlStateOf(error)) {
    case "42501":
    case "P0002":
      return { code: "NOT_FOUND", reason: CARD_NOT_FOUND };
    case "23505":
      return { code: "CONFLICT", reason: CARD_CONFLICT };
    case "22023": {
      const message = messageOf(error);
      const reason = message.includes(IDEMPOTENCY_MISMATCH)
        ? IDEMPOTENCY_MISMATCH
        : message.includes(DATE_FUTURE)
          ? DATE_FUTURE
          : CARD_INVALID;
      const field =
        reason === IDEMPOTENCY_MISMATCH ? "idempotencyKey" : reason === DATE_FUTURE ? "date" : "";
      return field
        ? { code: "VALIDATION", reason, fields: [{ field, reason }] }
        : { code: "VALIDATION", reason };
    }
    default:
      return null;
  }
}

/**
 * Runs one call of the Cards in a savepoint, so a refusal leaves the person's transaction usable,
 * and raises the refusal as a CardsRefusedError. Other errors go up unchanged.
 */
export async function cardsRefusalsTranslated<T>(
  tx: PersonTx,
  work: (savepoint: PersonTx) => Promise<T>,
): Promise<T> {
  try {
    return await tx.transaction(work);
  } catch (error) {
    const refused = cardsErrorOf(error);
    if (refused) throw new CardsRefusedError(refused);
    throw error;
  }
}
