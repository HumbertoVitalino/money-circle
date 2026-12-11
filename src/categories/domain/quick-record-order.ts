// Categories domain: the order of the categories in the quick record (BR7.1, BR7.3, NFR9.9).
// Pure TypeScript; the usage counts arrive as an argument, so Categories never calls the
// Ledger (ADR-007).
import type { CategoryUsageV1 } from "@/categories/contracts/categories-port.v1";
import { QUICK_RECORD_VISIBLE } from "./default-categories";

export interface OrderableCategory {
  categoryId: string;
  name: string;
  sortOrder: number;
}

/** The default order: position, then name, then identifier, always the same sequence. */
export function compareDefaultOrder(a: OrderableCategory, b: OrderableCategory): number {
  return (
    a.sortOrder - b.sortOrder ||
    a.name.localeCompare(b.name, "pt-BR") ||
    a.categoryId.localeCompare(b.categoryId)
  );
}

/**
 * Puts first the up to 5 most used of a list already in the default order, ties kept in that
 * order; the others follow in the default order. Counts of categories that are not in the
 * list (archived, of another kind or of another organizer) are ignored.
 */
export function mostUsedFirst<T extends { categoryId: string }>(
  inDefaultOrder: readonly T[],
  usage: readonly CategoryUsageV1[],
): T[] {
  const uses = new Map(usage.map((item) => [item.categoryId, item.uses]));
  const usesOf = (category: T) => uses.get(category.categoryId) ?? 0;
  const most = inDefaultOrder
    .filter((category) => usesOf(category) > 0)
    // The sort is stable: equal counts keep the default order.
    .sort((a, b) => usesOf(b) - usesOf(a))
    .slice(0, QUICK_RECORD_VISIBLE);
  return [...most, ...inDefaultOrder.filter((category) => !most.includes(category))];
}

/** The active categories of a kind as the quick record shows them. */
export function quickRecordOrder<T extends OrderableCategory>(
  active: readonly T[],
  usage: readonly CategoryUsageV1[],
): T[] {
  return mostUsedFirst([...active].sort(compareDefaultOrder), usage);
}
