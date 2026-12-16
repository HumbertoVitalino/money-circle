// Categories domain: the category of a transaction is active, of the same organizer and of
// the same kind (BR3.2); the default "Outras" of each kind is fixed (BR6.8).
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok, validation } from "@/shared-kernel/result";
import type { CategoryKind } from "./default-categories";

/** The default category that can be neither renamed nor archived, so one is always active. */
export const FIXED_CATEGORY_NAME = "Outras";

export function isFixedCategory(category: { isDefault: boolean; name: string }): boolean {
  return category.isDefault && category.name === FIXED_CATEGORY_NAME;
}

export interface CategoryFacts {
  organizerId: string;
  kind: CategoryKind;
  archivedAt: Date | null;
}

export function validateCategoryForTransaction(
  category: CategoryFacts | null,
  organizerId: string,
  kind: CategoryKind,
): Result<void> {
  if (
    !category ||
    category.archivedAt !== null ||
    category.organizerId !== organizerId ||
    category.kind !== kind
  ) {
    return validation("categoryId", "category.invalid");
  }
  return ok(undefined);
}
