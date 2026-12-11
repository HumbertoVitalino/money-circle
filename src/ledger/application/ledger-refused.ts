// Intent 261206, U3 (NFR7.14): a refusal the database gave to a Ledger write (the trigger of the
// write or app.answer_expense_confirmation). The repositories raise it after translating the
// SQLSTATE (src/ledger/infrastructure/ledger-errors.ts); the use cases turn it into a Result.
import type { DomainErrorV1, Result } from "@/shared-kernel/contracts/result.v1";

/** Reasons of the CONFLICT of an answer (NFR3.15, NFR3.16). */
export const CONFLICT_ANSWERED = "confirmation.answered";
export const CONFLICT_STALE = "confirmation.stale";
/** BR1.3: the named membership is not an active member other than the author. */
export const OWNER_INVALID = "ownership.memberInvalid";
/** BR1.2: Pessoal has no choice. */
export const OWNERSHIP_NOT_ALLOWED = "ownership.notAllowed";
export const EXPENSE_NOT_FOUND = "transaction.not_found";
/**
 * Intent 261206, U7 (BR2.1, NFR2.46): the "Pago com" is not a benefit of the author, active, on an
 * expense "Só minha" or of Pessoal without a card. Never says whose the benefit is.
 */
export const BENEFIT_NOT_USABLE = "benefit.notUsable";

export class LedgerRefusedError extends Error {
  override readonly name = "LedgerRefusedError";
  constructor(readonly error: DomainErrorV1) {
    super(error.reason);
  }
}

/**
 * Runs a write and answers its Result, turning a LedgerRefusedError into the failure it carries.
 * Any other error goes up unchanged.
 */
export async function withRefusals<T>(work: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof LedgerRefusedError) return { ok: false, error: error.error };
    throw error;
  }
}
