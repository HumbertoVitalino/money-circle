// categories/contracts/categories-port.v1.ts — owner: Categories
import type { Result } from "@/shared-kernel/contracts/result.v1";
import type { OrganizerId } from "@/organizers/contracts/organizers-port.v1";

export type CategoryId = string; // UUID
/** Intent 261206, U1 (BR4.1): only expense categories exist. */
export type TransactionKind = "expense";

export interface CategoryNameV1 {
  categoryId: CategoryId;
  name: string;
  kind: TransactionKind;
  archived: boolean;
}

export interface CategoryUsageV1 {
  categoryId: CategoryId;
  uses: number;
}

export interface CategoriesPortV1 {
  /** VALIDATION when the category is archived, of another kind, or of another organizer; NOT_FOUND when the caller is not a member. */
  validateForTransaction(
    organizerId: OrganizerId,
    categoryId: CategoryId,
    kind: TransactionKind,
  ): Promise<Result<void>>;
  /** Includes archived categories (FR3.3). */
  getCategoryNames(
    organizerId: OrganizerId,
    categoryIds: CategoryId[],
  ): Promise<Result<CategoryNameV1[]>>;
  /** U2. The 5 most used first, then the rest in default order (FR3.4). The usage counts come from LedgerPortV2.getCategoryUsage. */
  orderForQuickRecord(
    organizerId: OrganizerId,
    kind: TransactionKind,
    usage: CategoryUsageV1[],
  ): Promise<Result<CategoryNameV1[]>>;
}
