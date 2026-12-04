// Categories application: reaction to OrganizerCreated (contract 5, "Categories (U1)").
// Creates the default expense and income categories (BR3.1). If it fails, the whole
// transaction rolls back, the organizer included.
import { DEFAULT_CATEGORIES } from "@/categories/domain/default-categories";
import type { CategoryRepository } from "@/categories/infrastructure/category-repository";
import type { OrganizerCreatedV1 } from "@/platform/events/events.v1";

export async function onOrganizerCreated(
  event: OrganizerCreatedV1,
  deps: { categories: CategoryRepository },
): Promise<void> {
  await deps.categories.insertDefaults(event.organizerId, DEFAULT_CATEGORIES);
}
