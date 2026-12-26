// Composition of the U2 category use cases for the screens (server only): each call opens the
// person's transaction and builds the repositories and ports over that `tx`. U7: the transaction
// is opened for the person's live device session (NFR14.15). Intent 261220 (FR5.3, FR6.1): the
// organizers port also receives the invitation repository, for the pending invitations.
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
import { createInvitationRepository } from "@/organizers/infrastructure/invitation-repository";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import {
  type PersonSession,
  type PersonTx,
  withPersonTransaction,
} from "@/platform/db/person-transaction";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { notFound, ok } from "@/shared-kernel/result";

function organizersFor(tx: PersonTx, personId: string) {
  return createOrganizersPort({
    personId,
    organizers: createOrganizerRepository(tx),
    memberships: createMembershipRepository(tx),
    invitations: createInvitationRepository(tx),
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
export function loadCategories(session: PersonSession): Promise<Result<CategoriesData>> {
  return withPersonTransaction(session, async (tx) => {
    const organizers = organizersFor(tx, session.personId);
    const current = await organizers.getLastUsedOrganizer();
    if (!current.ok) return current;
    const mine = await organizers.listMyOrganizers();
    const organizer = mine.ok ? mine.value.find((o) => o.organizerId === current.value) : undefined;
    if (!organizer) return notFound();
    const listed = await listCategories(current.value, depsFor(tx, session.personId));
    if (!listed.ok) return listed;
    return ok({
      organizerId: current.value,
      organizerName: organizer.name,
      categories: listed.value,
    });
  });
}

export function createCategoryFor(
  session: PersonSession,
  input: { organizerId: string; kind: TransactionKind; name: string },
): Promise<Result<CategoryItem>> {
  return withPersonTransaction(session, (tx) =>
    createCategory(input, depsFor(tx, session.personId)),
  );
}

export function renameCategoryFor(
  session: PersonSession,
  input: { organizerId: string; categoryId: string; name: string },
): Promise<Result<CategoryItem>> {
  return withPersonTransaction(session, (tx) =>
    renameCategory(input, depsFor(tx, session.personId)),
  );
}

export function archiveCategoryFor(
  session: PersonSession,
  input: { organizerId: string; categoryId: string },
): Promise<Result<CategoryItem>> {
  return withPersonTransaction(session, (tx) =>
    archiveCategory(input, depsFor(tx, session.personId)),
  );
}

export function restoreCategoryFor(
  session: PersonSession,
  input: { organizerId: string; categoryId: string },
): Promise<Result<CategoryItem>> {
  return withPersonTransaction(session, (tx) =>
    restoreCategory(input, depsFor(tx, session.personId)),
  );
}
