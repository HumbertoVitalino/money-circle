// Organizers domain: roles, who may do what, and the author label of a membership (BR9.4,
// BR11.1, BR11.3, BR11.4, BR11.6). Pure TypeScript.
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { fail, ok } from "@/shared-kernel/result";

export type Role = "owner" | "member";
export type OrganizerKind = "personal" | "shared";
export type MembershipStatus = "active" | "ended";

/** What a person who ended her membership is shown as, in the transactions (BR11.6). */
export const EX_MEMBER_LABEL = "ex-membro";

export type MembershipAction = "invite" | "leave" | "remove" | "delete";

export interface CallerMembership {
  role: Role;
  organizerKind: OrganizerKind;
}

/**
 * Whether the caller's active membership allows the action. The personal organizer is never
 * shared (BR9.4). Any active member invites, resends and cancels (BR10.1–BR10.3); only the owner
 * removes and deletes (BR11.1); the owner does not leave, she deletes (BR11.3). A member without
 * the role gets FORBIDDEN; a non-member never reaches here, she gets NOT_FOUND (BR13.1).
 */
export function checkPermission(caller: CallerMembership, action: MembershipAction): Result<void> {
  if (caller.organizerKind === "personal") return fail("FORBIDDEN", "organizer.personal");
  switch (action) {
    case "invite":
      return ok(undefined);
    case "leave":
      return caller.role === "owner"
        ? fail("FORBIDDEN", "membership.ownerCannotLeave")
        : ok(undefined);
    case "remove":
    case "delete":
      return caller.role === "owner" ? ok(undefined) : fail("FORBIDDEN", "membership.ownerOnly");
  }
}

/** BR11.6: the name of the membership, or "ex-membro" once it ended. */
export function membershipLabel(membership: {
  status: MembershipStatus;
  displayName: string | null;
}): string {
  if (membership.status === "ended" || !membership.displayName) return EX_MEMBER_LABEL;
  return membership.displayName;
}
