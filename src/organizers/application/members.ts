// Organizers application: the Members tab, leaving and removing (F3, F6, F7; BR11.1–BR11.4,
// BR12.1, BR10.8). Each use case runs in one person transaction.
import { checkPermission, type Role } from "@/organizers/domain/membership";
import { createEvent } from "@/platform/events/events.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { fail, isUuid, notFound, ok } from "@/shared-kernel/result";
import { returnToPersonal, type RunInScope } from "./scope";

export interface MemberItem {
  membershipId: string;
  displayName: string;
  role: Role;
  joinedAt: string; // ISO 8601
  isMe: boolean;
}

export interface PendingInvitationItem {
  invitationId: string;
  email: string;
  sentAt: string; // ISO 8601
  expiresAt: string; // ISO 8601
}

export interface MembersView {
  organizerId: string;
  organizerName: string;
  myRole: Role;
  /** Active members by joining date (T12). */
  members: MemberItem[];
  invitations: PendingInvitationItem[];
  /** Only for the owner: what deleting would affect (BR12.1). */
  deleteImpact: { transactionCount: number; memberCount: number } | null;
}

/**
 * F3 (T12): the members and the pending invitations of a shared organizer; the expired ones are
 * deleted first (BR10.8). NOT_FOUND for a non-member (BR13.1), FORBIDDEN for the personal one.
 */
export function loadMembers(
  input: { organizerId: string },
  deps: { run: RunInScope; now?: () => Date },
): Promise<Result<MembersView>> {
  const now = deps.now ?? (() => new Date());
  return deps.run(async (scope) => {
    const caller = await scope.port.requireActiveMembership(input.organizerId);
    if (!caller.ok) return caller;
    if (caller.value.organizerKind === "personal") return fail("FORBIDDEN", "organizer.personal");

    await scope.invitations.deleteExpired(input.organizerId, now());
    const [members, invitations, mine] = [
      await scope.memberships.listActiveMembers(input.organizerId),
      await scope.invitations.listPending(input.organizerId),
      await scope.port.listMyOrganizers(),
    ];
    const organizer = mine.ok
      ? mine.value.find((o) => o.organizerId === input.organizerId)
      : undefined;
    if (!organizer) return notFound();

    let deleteImpact: MembersView["deleteImpact"] = null;
    if (caller.value.role === "owner") {
      const count = await scope.ledger.countOrganizerTransactions(input.organizerId);
      if (!count.ok) return count;
      deleteImpact = { transactionCount: count.value.count, memberCount: members.length - 1 };
    }

    return ok({
      organizerId: input.organizerId,
      organizerName: organizer.name,
      myRole: caller.value.role,
      members: members.map((m) => ({
        membershipId: m.membershipId,
        displayName: m.displayName,
        role: m.role,
        joinedAt: m.joinedAt.toISOString(),
        isMe: m.membershipId === caller.value.membershipId,
      })),
      invitations: invitations.map((i) => ({
        invitationId: i.invitationId,
        email: i.invitedEmail,
        sentAt: i.sentAt.toISOString(),
        expiresAt: i.expiresAt.toISOString(),
      })),
      deleteImpact,
    });
  });
}

/**
 * F6, BR11.3: a member leaves a shared organizer; the owner does not. The membership becomes an
 * ex-member (BR11.2), MembershipEnded is published and the personal organizer is the current one.
 */
export function leaveOrganizer(
  input: { organizerId: string },
  deps: { run: RunInScope; now?: () => Date },
): Promise<Result<void>> {
  return deps.run(async (scope) => {
    const caller = await scope.port.requireActiveMembership(input.organizerId);
    if (!caller.ok) return caller;
    const allowed = checkPermission(caller.value, "leave");
    if (!allowed.ok) return allowed;
    if (await scope.memberships.end(caller.value.membershipId, "left")) {
      await scope.publish(
        createEvent(
          "MembershipEnded",
          {
            organizerId: input.organizerId,
            membershipId: caller.value.membershipId,
            reason: "left",
          },
          deps.now,
        ),
      );
    }
    await returnToPersonal(scope);
    return ok(undefined);
  });
}

/**
 * F7, BR11.4: the owner removes another active member, who stops seeing the organizer at the
 * next request. A member without the role gets FORBIDDEN, with no effect (BR11.1).
 */
export function removeMember(
  input: { organizerId: string; membershipId: string },
  deps: { run: RunInScope; now?: () => Date },
): Promise<Result<{ membershipId: string }>> {
  return deps.run(async (scope) => {
    const caller = await scope.port.requireActiveMembership(input.organizerId);
    if (!caller.ok) return caller;
    const allowed = checkPermission(caller.value, "remove");
    if (!allowed.ok) return allowed;
    if (input.membershipId === caller.value.membershipId) {
      return fail("FORBIDDEN", "membership.cannotRemoveSelf");
    }
    const members = isUuid(input.membershipId)
      ? await scope.memberships.listActiveMembers(input.organizerId)
      : [];
    if (!members.some((m) => m.membershipId === input.membershipId)) {
      return notFound("membership.not_found");
    }
    if (await scope.memberships.end(input.membershipId, "removed")) {
      await scope.publish(
        createEvent(
          "MembershipEnded",
          { organizerId: input.organizerId, membershipId: input.membershipId, reason: "removed" },
          deps.now,
        ),
      );
    }
    return ok({ membershipId: input.membershipId });
  });
}
