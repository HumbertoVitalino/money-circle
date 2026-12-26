// IncomeSplit application: reaction to OrganizerDeleted (contract 5, "IncomeSplit (U6)"; F5,
// BR20.13). Deletes the incomes, the preferences and the frozen months of the organizer in the
// publisher's transaction, after Categories (U2) and the Ledger (U4) and before Organizers deletes
// the memberships, which the incomes and the frozen shares point to. A failure rolls the whole
// deletion back; repeating it finds nothing (NFR9.26).
//
// ORDER REQUIRED FROM THE PUBLISHER (Organizers, U3; account deletion, U7): publish while the
// caller is still the active owner, as the U2 and U4 reactions already require.
import type { SplitRepository } from "@/income-split/infrastructure/split-repository";
import type { OrganizerDeletedV1 } from "@/platform/events/events.v1";

export async function onOrganizerDeleted(
  event: OrganizerDeletedV1,
  deps: { split: Pick<SplitRepository, "deleteOrganizerIncomeSplit"> },
): Promise<void> {
  await deps.split.deleteOrganizerIncomeSplit(event.organizerId);
}
