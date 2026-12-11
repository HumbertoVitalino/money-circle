// Categories domain: the name of a category (BR6.1). Pure TypeScript, also used by the screen
// to help before sending; the server always checks it again.
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok, validation } from "@/shared-kernel/result";

export const CATEGORY_NAME_MAX = 40;

// Control characters that are not white space are never visible.
const INVISIBLE_CONTROL = /[^\P{Cc}\s]/gu;
const VISIBLE = /[^\p{C}\p{Z}\s]/u;

/** Unicode NFC, trimmed at both ends, with each run of inner spaces turned into one. */
export function normalizeCategoryName(name: string): string {
  return name.normalize("NFC").replace(INVISIBLE_CONTROL, "").replace(/\s+/gu, " ").trim();
}

/** 1 to 40 visible characters, counted by code point as the database does. */
export function validateCategoryName(name: string): Result<string> {
  const value = normalizeCategoryName(name);
  if (!VISIBLE.test(value)) return validation("name", "category.nameRequired");
  if ([...value].length > CATEGORY_NAME_MAX) return validation("name", "category.nameTooLong");
  return ok(value);
}
