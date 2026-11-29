// Organizers application: the U1 part of OrganizersPortV1 (contract 1), bound to the caller.
import type {
  ActiveMembershipV1,
  OrganizersPortV1,
} from "@/organizers/contracts/organizers-port.v1";
import { pickLastUsedOrganizer } from "@/organizers/domain/organizer";
import type { MembershipRepository } from "@/organizers/infrastructure/membership-repository";
import type { OrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isUuid, notFound, ok } from "@/shared-kernel/result";

export type OrganizersPortU1 = Pick<
  OrganizersPortV1,
  "requireActiveMembership" | "listMyOrganizers" | "getLastUsedOrganizer" | "setLastUsedOrganizer"
>;

export function createOrganizersPort(deps: {
  personId: string;
  organizers: OrganizerRepository;
  memberships: MembershipRepository;
}): OrganizersPortU1 {
  const { personId, organizers, memberships } = deps;

  return {
    /** NOT_FOUND for a non-member, also when the organizer exists (BR2.2, FR6.8). */
    async requireActiveMembership(organizerId): Promise<Result<ActiveMembershipV1>> {
      if (!isUuid(organizerId)) return notFound();
      const active = await memberships.findActive(organizerId, personId);
      return active ? ok(active) : notFound();
    },

    async listMyOrganizers() {
      return ok(await organizers.listForPerson(personId));
    },

    /** BR2.4: the most recently used organizer, or the personal one. */
    async getLastUsedOrganizer() {
      const organizerId = pickLastUsedOrganizer(await memberships.listActiveUsage(personId));
      return organizerId ? ok(organizerId) : notFound();
    },

    async setLastUsedOrganizer(organizerId) {
      if (!isUuid(organizerId)) return notFound();
      return (await memberships.touchLastUsed(organizerId, personId)) ? ok(undefined) : notFound();
    },
  };
}
