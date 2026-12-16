// organizers/contracts/organizers-port.v1.ts — owner: Organizers
import type { Result } from "@/shared-kernel/contracts/result.v1";

export type OrganizerId = string; // UUID
export type MembershipId = string; // UUID

export interface ActiveMembershipV1 {
  organizerId: OrganizerId;
  membershipId: MembershipId; // the caller's own membership
  role: "owner" | "member";
  organizerKind: "personal" | "shared";
}

export interface OrganizerSummaryV1 {
  organizerId: OrganizerId;
  name: string;
  kind: "personal" | "shared";
  activeMemberCount: number;
}

export interface ActiveMemberV1 {
  membershipId: MembershipId;
  displayName: string;
  joinedAt: string; // ISO 8601
}

export interface MembershipLabelV1 {
  membershipId: MembershipId;
  label: string; // displayName, or "ex-membro" when the membership ended
}

export interface OrganizersPortV1 {
  /** NOT_FOUND when the caller is not an active member (FR6.8): never FORBIDDEN, never a hint that the organizer exists. */
  requireActiveMembership(organizerId: OrganizerId): Promise<Result<ActiveMembershipV1>>;
  listMyOrganizers(): Promise<Result<OrganizerSummaryV1[]>>;
  getLastUsedOrganizer(): Promise<Result<OrganizerId>>;
  setLastUsedOrganizer(organizerId: OrganizerId): Promise<Result<void>>;
  /** U3. NOT_FOUND when the caller is not an active member. */
  listActiveMembers(organizerId: OrganizerId): Promise<Result<ActiveMemberV1[]>>;
  /** U3. Labels for authors, including memberships that already ended. */
  getMembershipLabels(
    organizerId: OrganizerId,
    membershipIds: MembershipId[],
  ): Promise<Result<MembershipLabelV1[]>>;
}
