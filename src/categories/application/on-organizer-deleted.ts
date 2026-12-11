// Categories application: reaction to OrganizerDeleted (contract 5, "Categories (U2)").
// Deletes every category of the organizer in the publisher's transaction (BR8.3): a failure
// rolls the whole deletion back, and repeating it finds nothing to delete (NFR9.10).
//
// ORDER REQUIRED FROM THE PUBLISHER (Organizers, U3; account deletion, U7): publish while the
// caller is still an active owner, before deleting the memberships and the organizer. The
// Ledger subscriber (U4) runs after this one and deletes the transactions of the organizer;
// the category foreign key is only checked at the end of the transaction.
import type { CategoryRepository } from "@/categories/infrastructure/category-repository";
import type { OrganizerDeletedV1 } from "@/platform/events/events.v1";

export async function onOrganizerDeleted(
  event: OrganizerDeletedV1,
  deps: { categories: CategoryRepository },
): Promise<void> {
  await deps.categories.deleteByOrganizer(event.organizerId);
}
