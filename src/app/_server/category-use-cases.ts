// Composition of the U2 category use cases for the screens (server only): each call opens the
// person's transaction and builds the repositories and ports over that `tx`.
import {
  archiveCategory,
  type CategoryDeps,
  type CategoryItem,
  createCategory,
  listCategories,
  renameCategory,
  restoreCategory,
} from "@/categories/application/manage-categories";
import type { TransactionKind } from "@/categories/contracts/categories-port.v1";
import { createCategoryRepository } from "@/categories/infrastructure/category-repository";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { notFound, ok } from "@/shared-kernel/result";

function organizersFor(tx: PersonTx, personId: string) {
  return createOrganizersPort({
    personId,
    organizers: createOrganizerRepository(tx),
    memberships: createMembershipRepository(tx),
  });
}

function depsFor(tx: PersonTx, personId: string): CategoryDeps {
  return {
    organizers: organizersFor(tx, personId),
    categories: createCategoryRepository(tx),
  };
}

export interface CategoriesData {
  organizerId: string;
  organizerName: string;
  /** Every category of the organizer, archived ones included, by kind in the default order. */
  categories: CategoryItem[];
}

/** F1 (T10): the categories of the current organizer, the last used one (BR2.4). */
export function loadCategories(personId: string): Promise<Result<CategoriesData>> {
  return withPersonTransaction(personId, async (tx) => {
    const organizers = organizersFor(tx, personId);
    const current = await organizers.getLastUsedOrganizer();
    if (!current.ok) return current;
    const mine = await organizers.listMyOrganizers();
    const organizer = mine.ok ? mine.value.find((o) => o.organizerId === current.value) : undefined;
    if (!organizer) return notFound();
    const listed = await listCategories(current.value, depsFor(tx, personId));
    if (!listed.ok) return listed;
    return ok({
      organizerId: current.value,
      organizerName: organizer.name,
      categories: listed.value,
    });
  });
}

export function createCategoryFor(
  personId: string,
  input: { organizerId: string; kind: TransactionKind; name: string },
): Promise<Result<CategoryItem>> {
  return withPersonTransaction(personId, (tx) => createCategory(input, depsFor(tx, personId)));
}

export function renameCategoryFor(
  personId: string,
  input: { organizerId: string; categoryId: string; name: string },
): Promise<Result<CategoryItem>> {
  return withPersonTransaction(personId, (tx) => renameCategory(input, depsFor(tx, personId)));
}

export function archiveCategoryFor(
  personId: string,
  input: { organizerId: string; categoryId: string },
): Promise<Result<CategoryItem>> {
  return withPersonTransaction(personId, (tx) => archiveCategory(input, depsFor(tx, personId)));
}

export function restoreCategoryFor(
  personId: string,
  input: { organizerId: string; categoryId: string },
): Promise<Result<CategoryItem>> {
  return withPersonTransaction(personId, (tx) => restoreCategory(input, depsFor(tx, personId)));
}
