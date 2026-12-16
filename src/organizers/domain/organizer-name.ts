// Organizers domain: the name of a shared organizer (BR9.1). Pure TypeScript, also used by the
// creation dialog in the browser to validate when leaving the field.
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok, validation } from "@/shared-kernel/result";

export const ORGANIZER_NAME_MAX = 60;

/** BR9.1: trimmed; 1 to 60 characters. Equal names between organizers are allowed. */
export function validateOrganizerName(name: string): Result<string> {
  const value = name.trim();
  if (value.length === 0) return validation("name", "organizer.nameRequired");
  if ([...value].length > ORGANIZER_NAME_MAX) return validation("name", "organizer.nameTooLong");
  return ok(value);
}
