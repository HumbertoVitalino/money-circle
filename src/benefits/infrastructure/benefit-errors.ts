// Benefits infrastructure, intent 261206 U7 (NFR2.47, NFR2.48, NFR7.30): the translation of the
// database refusals of Benefits at the entry point of the repository.
// - 42501 and P0002 are NOT_FOUND: a benefit or recharge that is not hers is never revealed (BR4.1).
// - 23505 is CONFLICT `benefit.kindTaken` (benefit_active_kind_uidx, also on restore, BR1.1, BR1.6);
//   the recharge key (benefit_recharge_key_uidx) is never translated here: the repository rereads it.
// - 23514 is NOT_FOUND for a recharge on a benefit she cannot see (`benefit.notFound`), CONFLICT for
//   an archived benefit (`benefit.archived`, BR1.3), and VALIDATION for the checks of the name and
//   the amount.
// - 22023 is VALIDATION, with the reason read from the message token (`date.future`, the month).
// Anything else goes up as it is, so the handler records it as `unexpected`.
import { BENEFIT_REASONS } from "@/benefits/domain/benefit";
import { sqlStateOf, unwrapDriverError } from "@/platform/db/errors";
import type { PersonTx } from "@/platform/db/person-transaction";
import type { DomainErrorV1 } from "@/shared-kernel/contracts/result.v1";

export { BENEFIT_REASONS };

/** The constraint of the recharge key: a repeat the repository rereads (F2). */
export const RECHARGE_KEY_CONSTRAINT = "benefit_recharge_key_uidx";

/** A refusal of the database, translated to the Result of contract 7. */
export class BenefitRefusedError extends Error {
  override readonly name = "BenefitRefusedError";
  constructor(readonly error: DomainErrorV1) {
    super(error.reason);
  }
}

export function driverFields(error: unknown): { message: string; constraint: string } {
  const inner = unwrapDriverError(error);
  if (typeof inner !== "object" || inner === null) return { message: "", constraint: "" };
  const { message, constraint_name: constraint } = inner as {
    message?: unknown;
    constraint_name?: unknown;
  };
  return {
    message: typeof message === "string" ? message : "",
    constraint: typeof constraint === "string" ? constraint : "",
  };
}

function validation(reason: string, field?: string): DomainErrorV1 {
  return field
    ? { code: "VALIDATION", reason, fields: [{ field, reason }] }
    : { code: "VALIDATION", reason };
}

function checkOf(message: string, constraint: string): DomainErrorV1 {
  if (message === "benefit.notFound")
    return { code: "NOT_FOUND", reason: BENEFIT_REASONS.notFound };
  if (message === "benefit.archived") return { code: "CONFLICT", reason: BENEFIT_REASONS.archived };
  if (constraint === "benefit_name_chk") return validation(BENEFIT_REASONS.nameInvalid, "name");
  if (constraint === "benefit_kind_chk") return validation(BENEFIT_REASONS.kindInvalid, "kind");
  if (constraint === "benefit_recharge_amount_chk") {
    return validation(BENEFIT_REASONS.amountInvalid, "amount");
  }
  if (constraint === "benefit_recharge_key_chk") {
    return validation(BENEFIT_REASONS.invalid, "idempotencyKey");
  }
  return validation(BENEFIT_REASONS.invalid);
}

/** The DomainError of a database refusal, or null when the error is not one. */
export function benefitErrorOf(error: unknown): DomainErrorV1 | null {
  const { message, constraint } = driverFields(error);
  switch (sqlStateOf(error)) {
    case "42501":
    case "P0002":
      return {
        code: "NOT_FOUND",
        reason: message.includes("recharge")
          ? BENEFIT_REASONS.rechargeNotFound
          : BENEFIT_REASONS.notFound,
      };
    case "23505":
      return constraint === RECHARGE_KEY_CONSTRAINT
        ? null
        : { code: "CONFLICT", reason: BENEFIT_REASONS.kindTaken };
    case "23514":
      return checkOf(message, constraint);
    case "22023":
      return message === "date.future"
        ? validation(BENEFIT_REASONS.dateFuture, "date")
        : message.includes("month")
          ? validation(BENEFIT_REASONS.monthInvalid, "month")
          : validation(BENEFIT_REASONS.invalid);
    default:
      return null;
  }
}

/**
 * Runs one write of Benefits in a savepoint, so a refusal leaves the person's transaction usable,
 * and raises the refusal as a BenefitRefusedError. Other errors go up unchanged.
 */
export async function benefitRefusalsTranslated<T>(
  tx: PersonTx,
  work: (savepoint: PersonTx) => Promise<T>,
): Promise<T> {
  try {
    return await tx.transaction(work);
  } catch (error) {
    const refused = benefitErrorOf(error);
    if (refused) throw new BenefitRefusedError(refused);
    throw error;
  }
}
