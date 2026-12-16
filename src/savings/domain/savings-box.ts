// Savings domain, intent 261206 U6: the rules of a box (BR1.1, BR1.2, BR1.7, BR1.8). Pure
// functions over integer cents, answering the Result of contract 7. The database keeps the same
// rules (checks, unique name index, limit trigger) for a call that does not pass here (NFR2.39).
import type { SavingsBoxV1 } from "@/savings/contracts/savings-port.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { fail, ok, validation } from "@/shared-kernel/result";

/** BR1.2, BR1.4, BR1.7: R$ 99.999.999,99, the largest box value and movement. */
export const MAX_SAVINGS_CENTS = 9_999_999_999;
/** BR1.1. */
export const MAX_BOX_NAME_LENGTH = 40;
/** NFR2.39: boxes per person, archived ones counted. */
export const MAX_BOXES_PER_PERSON = 100;

export const BOX_REASONS = {
  nameInvalid: "name.invalid",
  nameTaken: "name.taken",
  valueInvalid: "value.invalid",
  archived: "box.archived",
  notEmpty: "box.notEmpty",
  limit: "box.limit",
  notFound: "savings.not_found",
} as const;

/** BR1.1: trimmed, 1 to 40 characters. */
export function validateBoxName(raw: unknown): Result<string> {
  if (typeof raw !== "string") return validation("name", BOX_REASONS.nameInvalid);
  const name = raw.trim();
  if (name.length < 1 || [...name].length > MAX_BOX_NAME_LENGTH) {
    return validation("name", BOX_REASONS.nameInvalid);
  }
  return ok(name);
}

/** BR1.2, BR1.7: an integer from 0 to 9.999.999.999 cents. */
export function validateBoxValue(raw: unknown): Result<number> {
  if (typeof raw !== "number" || !Number.isSafeInteger(raw) || raw < 0 || raw > MAX_SAVINGS_CENTS) {
    return validation("value", BOX_REASONS.valueInvalid);
  }
  return ok(raw);
}

/** BR1.1: the name does not repeat among her boxes not archived, ignoring the case. */
export function nameIsTaken(
  name: string,
  boxes: readonly SavingsBoxV1[],
  exceptBoxId?: string,
): boolean {
  const lower = name.toLocaleLowerCase("pt-BR");
  return boxes.some(
    (box) =>
      !box.archived && box.boxId !== exceptBoxId && box.name.toLocaleLowerCase("pt-BR") === lower,
  );
}

/** BR1.7: only a box not archived changes its value or receives movements. */
export function requireActive(box: SavingsBoxV1): Result<SavingsBoxV1> {
  return box.archived ? fail("CONFLICT", BOX_REASONS.archived) : ok(box);
}

/** BR1.8: only a box with value zero is archived. */
export function canArchive(box: SavingsBoxV1): Result<void> {
  if (box.currentValueCents !== 0) return fail("CONFLICT", BOX_REASONS.notEmpty);
  return ok(undefined);
}

/** BR1.8 (Q5): restoring keeps BR1.1, the name not repeated among the boxes not archived. */
export function canRestore(box: SavingsBoxV1, boxes: readonly SavingsBoxV1[]): Result<void> {
  if (nameIsTaken(box.name, boxes, box.boxId)) return fail("CONFLICT", BOX_REASONS.nameTaken);
  return ok(undefined);
}

/** The boxes not archived, by name (F1), and the archived ones ("Arquivadas", Q5). */
export function splitByArchive(boxes: readonly SavingsBoxV1[]): {
  active: SavingsBoxV1[];
  archived: SavingsBoxV1[];
} {
  const byName = (a: SavingsBoxV1, b: SavingsBoxV1) =>
    a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" }) ||
    (a.boxId < b.boxId ? -1 : a.boxId > b.boxId ? 1 : 0);
  return {
    active: boxes.filter((b) => !b.archived).sort(byName),
    archived: boxes.filter((b) => b.archived).sort(byName),
  };
}
