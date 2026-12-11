// Benefits domain, intent 261206 U7: the rules of a recharge (BR1.3, BR1.5) and the cursor of the
// history (NFR1.72). Pure functions over integer cents and civil dates, answering the Result of
// contract 7. The database checks the same rules again (benefit_recharge_amount_chk and
// app.benefit_recharge_guard, NFR2.45).
import type { BenefitRechargeV1 } from "@/benefits/contracts/benefits-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { type CivilDate, isCivilDate } from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";
import { BENEFIT_REASONS } from "./benefit";

/** BR1.3: R$ 99.999.999,99, the largest recharge. */
export const MAX_RECHARGE_CENTS = 9_999_999_999;
/** NFR1.72. */
export const RECHARGE_PAGE_SIZE = 50;

/** BR1.3: an integer from 1 to 9.999.999.999 cents. */
export function validateRechargeAmount(raw: unknown): Result<number> {
  if (
    typeof raw !== "number" ||
    !Number.isSafeInteger(raw) ||
    raw < 1 ||
    raw > MAX_RECHARGE_CENTS
  ) {
    return validation("amount", BENEFIT_REASONS.amountInvalid);
  }
  return ok(raw);
}

/** A "YYYY-MM-DD" that exists in the calendar: the database cast never fails. */
export function isCalendarDate(raw: unknown): raw is CivilDate {
  if (!isCivilDate(raw)) return false;
  const [year, month, day] = raw.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/** BR1.3: a calendar date up to today in São Paulo; a future date is `date.future`. */
export function validateRechargeDate(raw: unknown, today: CivilDate): Result<CivilDate> {
  if (!isCalendarDate(raw)) return validation("date", BENEFIT_REASONS.dateInvalid);
  if (raw > today) return validation("date", BENEFIT_REASONS.dateFuture);
  return ok(raw);
}

/** F2: the key created when the dialog opens; 1 to 100 characters. */
export function validateIdempotencyKey(raw: unknown): Result<string> {
  if (typeof raw !== "string" || raw.length < 1 || raw.length > 100) {
    return validation("idempotencyKey", BENEFIT_REASONS.keyInvalid);
  }
  return ok(raw);
}

/** NFR1.72: the opaque position after the last recharge of a page. */
export function encodeRechargeCursor(recharge: BenefitRechargeV1): string {
  return `${recharge.rechargedOn}_${recharge.rechargeId}`;
}

const CURSOR =
  /^(\d{4}-\d{2}-\d{2})_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function decodeRechargeCursor(
  cursor: unknown,
): Result<{ rechargedOn: CivilDate; rechargeId: string }> {
  const match = typeof cursor === "string" ? CURSOR.exec(cursor) : null;
  if (!match || !isCalendarDate(match[1])) {
    return validation("cursor", BENEFIT_REASONS.cursorInvalid);
  }
  return ok({ rechargedOn: match[1]!, rechargeId: match[2]! });
}
