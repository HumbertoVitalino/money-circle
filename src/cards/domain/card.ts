// Cards domain, intent 261206 U5 (moved from Account; BR1.2, formerly BR16.1): a card's name and
// closing day.
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok, validation } from "@/shared-kernel/result";

export const MAX_CARD_NAME_LENGTH = 40;

/** BR1.2: trimmed, 1 to 40 characters. */
export function validateCardName(name: unknown): Result<string> {
  if (typeof name !== "string") return validation("name", "card.nameRequired");
  const trimmed = name.trim();
  if (trimmed.length === 0) return validation("name", "card.nameRequired");
  if ([...trimmed].length > MAX_CARD_NAME_LENGTH) return validation("name", "card.nameTooLong");
  return ok(trimmed);
}

/** BR1.2: a day between 1 and 31. */
export function validateClosingDay(day: unknown): Result<number> {
  return typeof day === "number" && Number.isInteger(day) && day >= 1 && day <= 31
    ? ok(day)
    : validation("closingDay", "card.closingDay");
}
