// Ledger application: reaction to OrganizerDeleted (contract 5, "Ledger (U4)"; F7, BR18.1).
// Deletes the transactions, recurring series and installment purchases of the organizer in the
// publisher's transaction, after Categories (U2) and before Organizers deletes the memberships:
// a failure rolls the whole deletion back, and repeating it finds nothing (NFR9.21).
//
// ORDER REQUIRED FROM THE PUBLISHER (Organizers, U3; account deletion, U7): publish while the
// caller is still the active owner, as the U2 and U3 reactions already require.
import type { LedgerCleanup } from "@/ledger/infrastructure/ledger-cleanup";
import type { OrganizerDeletedV1 } from "@/platform/events/events.v1";

export async function onOrganizerDeleted(
  event: OrganizerDeletedV1,
  deps: { cleanup: LedgerCleanup },
): Promise<void> {
  await deps.cleanup.deleteOrganizerLedger(event.organizerId);
}
