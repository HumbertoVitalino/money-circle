// Organizers application: what a use case works with inside one person transaction. The
// composition (src/app/_server/organizer-use-cases.ts) opens withPersonTransaction and builds the
// scope over that `tx`; the unit tests build it over the in-memory repositories. Anything that
// must not run inside the transaction (the sending counters, the email) is passed apart.
import type { LedgerPortV1 } from "@/ledger/contracts/ledger-port.v1";
import type { OrganizersPortV1 } from "@/organizers/contracts/organizers-port.v1";
import type { InvitationRepository } from "@/organizers/infrastructure/invitation-repository";
import type { MembershipRepository } from "@/organizers/infrastructure/membership-repository";
import type { OrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import type { DomainEventV1 } from "@/platform/events/events.v1";

export interface OrganizersScope {
  personId: string;
  port: OrganizersPortV1;
  organizers: OrganizerRepository;
  memberships: MembershipRepository;
  invitations: InvitationRepository;
  ledger: Pick<LedgerPortV1, "countOrganizerTransactions">;
  /** Publishes an event whose subscribers run in the same transaction (contract 5). */
  publish: (event: DomainEventV1) => Promise<void>;
}

/** Runs `work` in one person transaction: everything or nothing. */
export type RunInScope = <T>(work: (scope: OrganizersScope) => Promise<T>) => Promise<T>;

/** BR11.3, F8.4: after leaving or deleting, the personal organizer becomes the current one. */
export async function returnToPersonal(scope: OrganizersScope): Promise<void> {
  const personal = await scope.organizers.findPersonalOf(scope.personId);
  if (personal) await scope.memberships.touchLastUsed(personal.organizerId, scope.personId);
}
