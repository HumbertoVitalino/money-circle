// Savings infrastructure, intent 261206 U6 (NFR2.41, NFR7.27): the translation of the database
// refusals of Savings at the entry point of the repository. 42501 and P0002 are NOT_FOUND (a box
// or movement that is not hers is never revealed, BR3.1; no starting wealth, NFR3.49); 23514 is
// CONFLICT (an archived box, an archive with a value, the limit of boxes, a deletion that would go
// below zero); 23505 is CONFLICT (the name of a box not archived, BR1.1); 22023 is VALIDATION,
// with the reason read from the message token. The detail of `redeem.aboveValue` (the current
// value) is never read here: the screen reads the value again, and nothing logs it (NFR7.27).
// Anything else goes up as it is, so the handler records it as `unexpected`.
import { sqlStateOf, unwrapDriverError } from "@/platform/db/errors";
import type { PersonTx } from "@/platform/db/person-transaction";
import type { DomainErrorV1 } from "@/shared-kernel/contracts/result.v1";

/** The stable reasons of the Savings refusals (the keys of the pt-BR texts). */
export const SAVINGS_REASONS = {
  boxNotFound: "savings.not_found",
  movementNotFound: "movement.not_found",
  wealthMissing: "wealth.missing",
  nameInvalid: "name.invalid",
  nameTaken: "name.taken",
  boxArchived: "box.archived",
  boxNotEmpty: "box.notEmpty",
  boxLimit: "box.limit",
  wouldGoNegative: "movement.wouldGoNegative",
  amountInvalid: "amount.invalid",
  valueInvalid: "value.invalid",
  aboveCeiling: "value.aboveCeiling",
  aboveValue: "redeem.aboveValue",
  dateInvalid: "date.invalid",
  dateOutOfRange: "date.outOfRange",
  idempotencyMismatch: "idempotency.mismatch",
  invalid: "savings.invalid",
} as const;

/** A refusal of the database, translated to the Result of contract 7. */
export class SavingsRefusedError extends Error {
  override readonly name = "SavingsRefusedError";
  constructor(readonly error: DomainErrorV1) {
    super(error.reason);
  }
}

function driverFields(error: unknown): { message: string; constraint: string } {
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

const VALIDATION_FIELDS: Record<string, string> = {
  [SAVINGS_REASONS.aboveValue]: "amount",
  [SAVINGS_REASONS.aboveCeiling]: "amount",
  [SAVINGS_REASONS.amountInvalid]: "amount",
  [SAVINGS_REASONS.dateOutOfRange]: "date",
  [SAVINGS_REASONS.idempotencyMismatch]: "idempotencyKey",
};

function validationOf(message: string): DomainErrorV1 {
  const reason =
    message === "amount.outOfRange"
      ? SAVINGS_REASONS.amountInvalid
      : (Object.keys(VALIDATION_FIELDS).find((token) => message === token) ??
        SAVINGS_REASONS.invalid);
  const field = VALIDATION_FIELDS[reason];
  return field
    ? { code: "VALIDATION", reason, fields: [{ field, reason }] }
    : { code: "VALIDATION", reason };
}

function conflictOf(message: string, constraint: string): DomainErrorV1 {
  if (message === SAVINGS_REASONS.wouldGoNegative) {
    return { code: "CONFLICT", reason: SAVINGS_REASONS.wouldGoNegative };
  }
  if (message === "savings_box.limit")
    return { code: "CONFLICT", reason: SAVINGS_REASONS.boxLimit };
  if (constraint === "savings_box_archive_chk") {
    return { code: "CONFLICT", reason: SAVINGS_REASONS.boxNotEmpty };
  }
  if (constraint === "savings_box_name_chk") {
    return {
      code: "VALIDATION",
      reason: SAVINGS_REASONS.nameInvalid,
      fields: [{ field: "name", reason: SAVINGS_REASONS.nameInvalid }],
    };
  }
  if (constraint === "savings_box_value_chk") {
    return {
      code: "VALIDATION",
      reason: SAVINGS_REASONS.valueInvalid,
      fields: [{ field: "value", reason: SAVINGS_REASONS.valueInvalid }],
    };
  }
  return { code: "CONFLICT", reason: SAVINGS_REASONS.boxArchived };
}

/** The DomainError of a database refusal, or null when the error is not one. */
export function savingsErrorOf(error: unknown): DomainErrorV1 | null {
  const { message, constraint } = driverFields(error);
  switch (sqlStateOf(error)) {
    case "42501":
    case "P0002":
      return {
        code: "NOT_FOUND",
        reason: message.includes("movement")
          ? SAVINGS_REASONS.movementNotFound
          : message.includes("starting wealth")
            ? SAVINGS_REASONS.wealthMissing
            : SAVINGS_REASONS.boxNotFound,
      };
    case "23514":
      return conflictOf(message, constraint);
    case "23505":
      return { code: "CONFLICT", reason: SAVINGS_REASONS.nameTaken };
    case "22023":
      return validationOf(message);
    default:
      return null;
  }
}

/**
 * Runs one write of Savings in a savepoint, so a refusal leaves the person's transaction usable,
 * and raises the refusal as a SavingsRefusedError. Other errors go up unchanged.
 */
export async function savingsRefusalsTranslated<T>(
  tx: PersonTx,
  work: (savepoint: PersonTx) => Promise<T>,
): Promise<T> {
  try {
    return await tx.transaction(work);
  } catch (error) {
    const refused = savingsErrorOf(error);
    if (refused) throw new SavingsRefusedError(refused);
    throw error;
  }
}
