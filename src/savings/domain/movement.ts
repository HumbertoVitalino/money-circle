// Savings domain, intent 261206 U6: the rules of an investment and a redemption (BR1.4, BR1.5,
// BR1.6, BR1.9, BR1.10) and the cursor of the history (NFR1.64). Pure functions over integer
// cents and civil dates, answering the Result of contract 7. The restricted functions of the
// database check the same rules again under the lock of the box (NFR2.41).
import type { SavingsBoxV1, SavingsMovementV1 } from "@/savings/contracts/savings-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { addCents, subCents } from "@/shared-kernel/money";
import { type CivilDate, isCivilDate, type MonthRef, monthOfDate } from "@/shared-kernel/month-ref";
import { fail, notFound, ok, validation } from "@/shared-kernel/result";
import { BOX_REASONS, MAX_SAVINGS_CENTS } from "./savings-box";

export const MOVEMENT_REASONS = {
  amountInvalid: "amount.invalid",
  aboveCeiling: "value.aboveCeiling",
  aboveValue: "redeem.aboveValue",
  dateInvalid: "date.invalid",
  dateOutOfRange: "date.outOfRange",
  wealthMissing: "wealth.missing",
  wouldGoNegative: "movement.wouldGoNegative",
  notFound: "movement.not_found",
  keyInvalid: "idempotency.invalid",
  cursorInvalid: "cursor.invalid",
} as const;

/** NFR1.64. */
export const MOVEMENT_PAGE_SIZE = 50;

/** BR1.4, BR1.6: an integer from 1 to 9.999.999.999 cents. */
export function validateAmount(raw: unknown): Result<number> {
  if (typeof raw !== "number" || !Number.isSafeInteger(raw) || raw < 1 || raw > MAX_SAVINGS_CENTS) {
    return validation("amount", MOVEMENT_REASONS.amountInvalid);
  }
  return ok(raw);
}

/** BR1.11: the key created when the dialog opens; 1 to 100 characters. */
export function validateIdempotencyKey(raw: unknown): Result<string> {
  if (typeof raw !== "string" || raw.length < 1 || raw.length > 100) {
    return validation("idempotencyKey", MOVEMENT_REASONS.keyInvalid);
  }
  return ok(raw);
}

/** A "YYYY-MM-DD" that exists in the calendar (no 30 of February): the database cast never fails. */
export function isCalendarDate(raw: unknown): raw is CivilDate {
  if (!isCivilDate(raw)) return false;
  const [year, month, day] = raw.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/**
 * BR1.9: from the first day of the start month to today in São Paulo. Without a starting wealth
 * there is no start month, and the movement is NOT_FOUND (NFR3.49).
 */
export function checkMovementDate(
  raw: unknown,
  startMonth: MonthRef | null,
  today: CivilDate,
): Result<CivilDate> {
  if (!isCalendarDate(raw)) return validation("date", MOVEMENT_REASONS.dateInvalid);
  if (startMonth === null) return notFound(MOVEMENT_REASONS.wealthMissing);
  if (raw < `${startMonth}-01` || raw > today) {
    return validation("date", MOVEMENT_REASONS.dateOutOfRange);
  }
  return ok(raw);
}

/** BR1.4: the value after an investment, within the ceiling; an archived box is a CONFLICT. */
export function valueAfterInvest(box: SavingsBoxV1, amountCents: number): Result<number> {
  if (box.archived) return fail("CONFLICT", BOX_REASONS.archived);
  const after = addCents(box.currentValueCents, amountCents);
  if (!after.ok || after.cents > MAX_SAVINGS_CENTS) {
    return validation("amount", MOVEMENT_REASONS.aboveCeiling);
  }
  return ok(after.cents);
}

/** BR1.6: the value after a redemption, never below zero. */
export function valueAfterRedeem(box: SavingsBoxV1, amountCents: number): Result<number> {
  if (box.archived) return fail("CONFLICT", BOX_REASONS.archived);
  if (amountCents > box.currentValueCents) {
    return validation("amount", MOVEMENT_REASONS.aboveValue);
  }
  return ok(box.currentValueCents - amountCents);
}

/**
 * BR1.10: the value of the box after deleting `movement`: an investment goes out (never below
 * zero), a redemption comes back (never above the ceiling).
 */
export function valueAfterDeletion(box: SavingsBoxV1, movement: SavingsMovementV1): Result<number> {
  if (box.archived) return fail("CONFLICT", BOX_REASONS.archived);
  if (movement.kind === "invest") {
    const after = subCents(box.currentValueCents, movement.amountCents);
    if (!after.ok || after.cents < 0) return fail("CONFLICT", MOVEMENT_REASONS.wouldGoNegative);
    return ok(after.cents);
  }
  const after = addCents(box.currentValueCents, movement.amountCents);
  if (!after.ok || after.cents > MAX_SAVINGS_CENTS) {
    return validation("amount", MOVEMENT_REASONS.aboveCeiling);
  }
  return ok(after.cents);
}

/**
 * F6: what deleting a movement does, for the confirmation ("A caixinha perde R$ 500,00 e o saldo
 * de dezembro sobe R$ 500,00."): the box and the balance of the movement's month move opposite.
 */
export function deletionEffect(movement: SavingsMovementV1): {
  month: MonthRef;
  box: "loses" | "gains";
  balance: "rises" | "falls";
  amountCents: number;
} {
  const invest = movement.kind === "invest";
  return {
    month: monthOfDate(movement.occurredOn),
    box: invest ? "loses" : "gains",
    balance: invest ? "rises" : "falls",
    amountCents: movement.amountCents,
  };
}

/**
 * BR1.5: how much the closing balance of the month goes below zero after an investment of
 * `amountCents`, or null when it does not. A notice, never a block (FR7.4).
 */
export function negativeAfterInvest(closingCents: number, amountCents: number): number | null {
  const after = subCents(closingCents, amountCents);
  if (!after.ok) return null;
  return after.cents < 0 ? -after.cents : null;
}

/** NFR1.64: the position after the last movement of a page, as an opaque text. */
export function encodeMovementCursor(movement: SavingsMovementV1): string {
  return `${movement.occurredOn}_${movement.movementId}`;
}

const CURSOR =
  /^(\d{4}-\d{2}-\d{2})_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function decodeMovementCursor(
  cursor: unknown,
): Result<{ occurredOn: CivilDate; movementId: string }> {
  const match = typeof cursor === "string" ? CURSOR.exec(cursor) : null;
  if (!match || !isCalendarDate(match[1])) {
    return validation("cursor", MOVEMENT_REASONS.cursorInvalid);
  }
  return ok({ occurredOn: match[1]!, movementId: match[2]! });
}
