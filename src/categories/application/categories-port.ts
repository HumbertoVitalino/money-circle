// Categories application: CategoriesPortV1 (contract 2), bound to the caller.
import type { CategoriesPortV1, CategoryNameV1 } from "@/categories/contracts/categories-port.v1";
import { validateCategoryForTransaction } from "@/categories/domain/category-rules";
import { quickRecordOrder } from "@/categories/domain/quick-record-order";
import type {
  CategoryRecord,
  CategoryRepository,
} from "@/categories/infrastructure/category-repository";
import type { OrganizersPortU1 } from "@/organizers/application/organizers-port";
import { isUuid, ok, validation } from "@/shared-kernel/result";

export type CategoriesPortU1 = Pick<
  CategoriesPortV1,
  "validateForTransaction" | "getCategoryNames"
>;

function toName(record: CategoryRecord): CategoryNameV1 {
  return {
    categoryId: record.categoryId,
    name: record.name,
    kind: record.kind,
    archived: record.archivedAt !== null,
  };
}

export function createCategoriesPort(deps: {
  organizers: Pick<OrganizersPortU1, "requireActiveMembership">;
  categories: CategoryRepository;
}): CategoriesPortV1 {
  const { organizers, categories } = deps;

  return {
    async validateForTransaction(organizerId, categoryId, kind) {
      const membership = await organizers.requireActiveMembership(organizerId);
      if (!membership.ok) return membership;
      if (!isUuid(categoryId)) return validation("categoryId", "category.invalid");
      return validateCategoryForTransaction(
        await categories.findById(categoryId),
        organizerId,
        kind,
      );
    },

    async getCategoryNames(organizerId, categoryIds) {
      const membership = await organizers.requireActiveMembership(organizerId);
      if (!membership.ok) return membership;
      const ids = categoryIds.filter(isUuid);
      return ok((await categories.findNames(organizerId, ids)).map(toName));
    },

    /** Active categories of a kind for the quick record; without usage, the default order. */
    async orderForQuickRecord(organizerId, kind, usage) {
      const membership = await organizers.requireActiveMembership(organizerId);
      if (!membership.ok) return membership;
      const active = await categories.listActive(organizerId, kind);
      return ok(quickRecordOrder(active, usage).map(toName));
    },
  };
}
