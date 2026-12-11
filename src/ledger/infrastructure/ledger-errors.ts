// Intent 261206, U3 (NFR7.14): the translation of the database refusals of the Ledger at the
// entry point of the repositories. The trigger of the write and the restricted functions signal
// with SQLSTATE (contract 12): 22023 → VALIDATION, 42501 → NOT_FOUND (never revealing the
// expense), 40001 and 40P01 → CONFLICT. Anything else is not translated: it goes up as it is, so
// the handler records it as `unexpected`.
// Intent 261206, U7 (NFR2.46): the "Pago com" trigger refuses with 23514 `benefit.notUsable`, and
// with 42501 when someone other than the author changes the mark; both become VALIDATION
// `benefit.notUsable` on the field `paidWith`, never revealing whose the benefit is.
import {
  BENEFIT_NOT_USABLE,
  CONFLICT_ANSWERED,
  CONFLICT_STALE,
  EXPENSE_NOT_FOUND,
  LedgerRefusedError,
  OWNER_INVALID,
} from "@/ledger/application/ledger-refused";
import { sqlStateOf, unwrapDriverError } from "@/platform/db/errors";
import type { PersonTx } from "@/platform/db/person-transaction";
import type { DomainErrorV1 } from "@/shared-kernel/contracts/result.v1";

/** The DomainError of a database refusal, or null when the error is not one. */
export function ledgerErrorOf(error: unknown): DomainErrorV1 | null {
  if (isPaidWithRefusal(error)) {
    return {
      code: "VALIDATION",
      reason: BENEFIT_NOT_USABLE,
      fields: [{ field: "paidWith", reason: BENEFIT_NOT_USABLE }],
    };
  }
  switch (sqlStateOf(error)) {
    case "22023":
      return {
        code: "VALIDATION",
        reason: OWNER_INVALID,
        fields: [{ field: "ownership", reason: OWNER_INVALID }],
      };
    case "42501":
      return { code: "NOT_FOUND", reason: EXPENSE_NOT_FOUND };
    case "40001": {
      const hint = (unwrapDriverError(error) as { hint?: unknown }).hint;
      return { code: "CONFLICT", reason: hint === "stale" ? CONFLICT_STALE : CONFLICT_ANSWERED };
    }
    case "40P01":
      return { code: "CONFLICT", reason: CONFLICT_ANSWERED };
    default:
      return null;
  }
}

/** U7: a refusal of zz_paid_with_benefit_guard, told by its message token. */
function isPaidWithRefusal(error: unknown): boolean {
  const state = sqlStateOf(error);
  if (state !== "23514" && state !== "42501") return false;
  const message = (unwrapDriverError(error) as { message?: unknown } | null)?.message;
  if (typeof message !== "string") return false;
  return state === "23514"
    ? message === BENEFIT_NOT_USABLE
    : message.startsWith("paid_with_benefit:");
}

/**
 * Runs one write of the Ledger in a savepoint, so a refusal leaves the person's transaction
 * usable, and raises the refusal as a LedgerRefusedError. Other errors go up unchanged.
 */
export async function refusalsTranslated<T>(
  tx: PersonTx,
  work: (savepoint: PersonTx) => Promise<T>,
): Promise<T> {
  try {
    return await tx.transaction(work);
  } catch (error) {
    const refused = ledgerErrorOf(error);
    if (refused) throw new LedgerRefusedError(refused);
    throw error;
  }
}
