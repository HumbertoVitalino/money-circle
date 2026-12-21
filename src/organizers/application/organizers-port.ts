// Organizers application: OrganizersPortV1 (contract 1), bound to the caller. U1 offers
// requireActiveMembership, listMyOrganizers, getLastUsedOrganizer and setLastUsedOrganizer;
// U3 adds listActiveMembers and getMembershipLabels and lists the switcher in its order. Intent
// 261220 adds listPendingInvitations, the state of the invitation in the first steps (FR5.3).
import type {
  ActiveMembershipV1,
  OrganizersPortV1,
} from "@/organizers/contracts/organizers-port.v1";
import { isInvitationExpired } from "@/organizers/domain/invitation";
import { membershipLabel } from "@/organizers/domain/membership";
import { pickLastUsedOrganizer, sortForSwitcher } from "@/organizers/domain/organizer";
import type { InvitationRepository } from "@/organizers/infrastructure/invitation-repository";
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
  invitations: Pick<InvitationRepository, "listPending">;
  now?: () => Date;
}): OrganizersPortV1 {
  const { personId, organizers, memberships, invitations } = deps;
  const now = deps.now ?? (() => new Date());

  async function requireActiveMembership(organizerId: string): Promise<Result<ActiveMembershipV1>> {
    if (!isUuid(organizerId)) return notFound();
    const active = await memberships.findActive(organizerId, personId);
    return active ? ok(active) : notFound();
  }

  return {
    /** NOT_FOUND for a non-member, also when the organizer exists (BR2.2, FR6.8). */
    requireActiveMembership,

    /** BR9.2: the personal organizer first, then the shared ones by name. */
    async listMyOrganizers() {
      return ok(sortForSwitcher(await organizers.listForPerson(personId)));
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

    /** U3. The active members by joining date; NOT_FOUND for a non-member (BR13.1). */
    async listActiveMembers(organizerId) {
      const caller = await requireActiveMembership(organizerId);
      if (!caller.ok) return caller;
      const members = await memberships.listActiveMembers(organizerId);
      return ok(
        members.map((m) => ({
          membershipId: m.membershipId,
          displayName: m.displayName,
          joinedAt: m.joinedAt.toISOString(),
        })),
      );
    },

    /**
     * U3, BR11.6: the label of each authoring membership of this organizer, "ex-membro" when it
     * ended. Identifiers of other organizers, or that are not identifiers, are ignored.
     */
    async getMembershipLabels(organizerId, membershipIds) {
      const caller = await requireActiveMembership(organizerId);
      if (!caller.ok) return caller;
      const ids = [...new Set(membershipIds.filter(isUuid))];
      const found = await memberships.findLabels(organizerId, ids);
      return ok(found.map((m) => ({ membershipId: m.membershipId, label: membershipLabel(m) })));
    },

    /** Intent 261220 (FR5.3, FR6.1): without a valid invitation, inviting is to do again. */
    async listPendingInvitations(organizerId) {
      const caller = await requireActiveMembership(organizerId);
      if (!caller.ok) return caller;
      const at = now();
      const pending = await invitations.listPending(organizerId);
      return ok(
        pending
          .filter((i) => !isInvitationExpired(i.expiresAt, at))
          .map((i) => ({
            invitationId: i.invitationId,
            email: i.invitedEmail,
            expiresAt: i.expiresAt.toISOString(),
          })),
      );
    },
  };
}
