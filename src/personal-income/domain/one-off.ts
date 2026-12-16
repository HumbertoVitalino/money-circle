// PersonalIncome domain (intent 261206, U2): the one-off income, money that comes in once and
// counts only in the entries of the month of its date, never in the Divisão (BR2.1–BR2.6). Pure
// functions that answer `Result`; amounts are integer cents (NFR3.1), dates are "YYYY-MM-DD" civil
// dates of São Paulo.
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isCivilDate, lastDayOfMonth, type MonthRef } from "@/shared-kernel/month-ref";
import { fail, ok, validation } from "@/shared-kernel/result";

/** BR2.1: from this date on. */
export const FIRST_ONE_OFF_DATE = "2000-01-01";
/** BR2.2: R$ 0,01 to R$ 9.999.999,99. */
export const MIN_ONE_OFF_CENTS = 1;
export const MAX_ONE_OFF_CENTS = 999_999_999;
/** BR2.3 */
export const MAX_ONE_OFF_DESCRIPTION_LENGTH = 140;
/** The idempotency key the form generates once per opening (a UUID; at most 64 characters). */
export const MAX_IDEMPOTENCY_KEY_LENGTH = 64;

/** Stable reasons of the VALIDATION errors; the screens map them to pt-BR texts. */
export const ONE_OFF_REASONS = {
  date: "oneOff.date",
  amount: "oneOff.amount",
  description: "oneOff.description",
  key: "oneOff.key",
  notFound: "oneOff.not_found",
} as const;

/** OneOffIncome (U2 entities.md). Never changed (BR2.5). */
export interface OneOffIncome {
  oneOffId: string;
  receivedOn: string;
  amountCents: number;
  description: string;
}

export interface NewOneOffIncome {
  receivedOn: string;
  amountCents: number;
  description: string;
  idempotencyKey: string;
}

/** Whether `raw` is a real "YYYY-MM-DD" date (the day exists in its month). */
function isRealDate(raw: unknown): raw is string {
  if (!isCivilDate(raw)) return false;
  const day = Number(raw.slice(8, 10));
  return day >= 1 && day <= lastDayOfMonth(raw.slice(0, 7) as MonthRef);
}

/**
 * BR2.1–BR2.3: the date from 2000-01-01 to `today`, the amount from 1 to 999.999.999 cents and the
 * description of 1 to 140 characters once trimmed. The first invalid field answers; the
 * description comes back trimmed.
 */
export function validateOneOff(
  raw: { receivedOn: unknown; amountCents: unknown; description: unknown; idempotencyKey: unknown },
  today: string,
): Result<NewOneOffIncome> {
  const { receivedOn, amountCents, description, idempotencyKey } = raw;
  if (!isRealDate(receivedOn) || receivedOn < FIRST_ONE_OFF_DATE || receivedOn > today) {
    return validation("receivedOn", ONE_OFF_REASONS.date);
  }
  if (
    typeof amountCents !== "number" ||
    !Number.isSafeInteger(amountCents) ||
    amountCents < MIN_ONE_OFF_CENTS ||
    amountCents > MAX_ONE_OFF_CENTS
  ) {
    return validation("amountCents", ONE_OFF_REASONS.amount);
  }
  const text = typeof description === "string" ? description.trim() : "";
  if (text.length < 1 || [...text].length > MAX_ONE_OFF_DESCRIPTION_LENGTH) {
    return validation("description", ONE_OFF_REASONS.description);
  }
  if (
    typeof idempotencyKey !== "string" ||
    idempotencyKey.length < 1 ||
    idempotencyKey.length > MAX_IDEMPOTENCY_KEY_LENGTH
  ) {
    return validation("idempotencyKey", ONE_OFF_REASONS.key);
  }
  return ok({ receivedOn, amountCents, description: text, idempotencyKey });
}

/** BR2.6: the one-off incomes of a month add up only in its total. Integer sum (NFR3.1). */
export function oneOffTotal(oneOffs: readonly { amountCents: number }[]): number {
  let total = 0;
  for (const oneOff of oneOffs) total += oneOff.amountCents;
  return total;
}

/** NOT_FOUND for a one-off income that is not the person's (BR2.5, BR4.1). */
export function oneOffNotFound<T = never>(): Result<T> {
  return fail("NOT_FOUND", ONE_OFF_REASONS.notFound);
}
