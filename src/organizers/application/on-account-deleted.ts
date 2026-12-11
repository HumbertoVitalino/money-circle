// Organizers application: reaction to AccountDeleted (contract 5, "Organizers (U3)"; F9,
// BR12.2). Runs in the transaction of the account deletion (U7), with the person's identity.
// For each active membership of the person, in this order:
//   1. the only active participant (the personal organizer, or a shared one without other
//      members): publish OrganizerDeleted, then delete the organizer, as in BR12.1;
//   2. otherwise, the owner hands the organizer to the oldest active member;
//   3. the membership becomes an ex-member and MembershipEnded is published.
// At the end, the pending invitations to her email are deleted (BR10.8), then (intent 261206, U4)
// her rows of app.membership_exit (step (5) of contract 15). Any failure undoes the
// whole account deletion; publishing it again finds nothing and ends without error (NFR9.12).
import type { InvitationRepository } from "@/organizers/infrastructure/invitation-repository";
import type { MembershipRepository } from "@/organizers/infrastructure/membership-repository";
import type { OrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import {
  createEvent,
  type AccountDeletedV1,
  type DomainEventV1,
} from "@/platform/events/events.v1";

export interface OnAccountDeletedDeps {
  organizers: OrganizerRepository;
  memberships: MembershipRepository;
  invitations: InvitationRepository;
  publish: (event: DomainEventV1) => Promise<void>;
  now?: () => Date;
}

export class AccountDeletedOfAnotherPersonError extends Error {
  override readonly name = "AccountDeletedOfAnotherPersonError";
  constructor() {
    super("AccountDeleted must be published in the transaction of that same person");
  }
}

export async function onAccountDeleted(
  event: AccountDeletedV1,
  deps: OnAccountDeletedDeps,
): Promise<void> {
  const caller = await deps.organizers.markAccountDeletion();
  if (caller !== event.personId) throw new AccountDeletedOfAnotherPersonError();

  for (const membership of await deps.memberships.listActiveOf(event.personId)) {
    const { organizerId, membershipId } = membership;
    if ((await deps.memberships.countActive(organizerId)) <= 1) {
      await deps.publish(
        createEvent("OrganizerDeleted", { organizerId, reason: "account-deleted" }, deps.now),
      );
      await deps.organizers.deleteSoleOnAccountDeletion(organizerId);
      continue;
    }
    if (membership.role === "owner") await deps.memberships.transferOwnership(organizerId);
    if (await deps.memberships.end(membershipId, "account-deleted")) {
      await deps.publish(
        createEvent(
          "MembershipEnded",
          { organizerId, membershipId, reason: "account-deleted" },
          deps.now,
        ),
      );
    }
  }
  await deps.invitations.deleteMine();
  // Intent 261206, U4 (contract 15, step (5); BR8.4, NFR3.33): the person's rows of
  // app.membership_exit, after every membership ended. person_id has no cascade, so a row left
  // over would make the deletion of the profile fail instead of leaving her data behind.
  await deps.organizers.deleteMyExitsOnAccountDeletion();
}
