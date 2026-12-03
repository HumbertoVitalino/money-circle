// Organizers infrastructure: Membership repository over `app.membership`, inside the person's
// transaction. Column privileges let the person change only `last_used_at`; every other change
// (ending a membership, handing over the ownership) goes through the restricted functions of
// the u3_organizers_security migration, which check the caller themselves (NFR3.13).
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";
import { membership, organizer } from "@/platform/db/schema";
import type { OrganizerKind } from "./organizer-repository";

export type MembershipRole = "owner" | "member";
export type EndReason = "left" | "removed" | "account-deleted";

export interface ActiveMembershipRecord {
  organizerId: string;
  membershipId: string;
  role: MembershipRole;
  organizerKind: OrganizerKind;
}

export interface MembershipUsageRecord {
  organizerId: string;
  organizerKind: OrganizerKind;
  lastUsedAt: Date | null;
}

export interface ActiveMemberRecord {
  membershipId: string;
  displayName: string;
  role: MembershipRole;
  joinedAt: Date;
}

export interface MembershipLabelRecord {
  membershipId: string;
  status: "active" | "ended";
  displayName: string | null;
}

export interface MembershipRepository {
  createOwner(input: {
    membershipId: string;
    organizerId: string;
    personId: string;
  }): Promise<void>;
  /** The caller's active membership in the organizer, or null (also when RLS hides it). */
  findActive(organizerId: string, personId: string): Promise<ActiveMembershipRecord | null>;
  /** Active memberships of the person, with their last use (BR2.4). */
  listActiveUsage(personId: string): Promise<MembershipUsageRecord[]>;
  /** Marks the organizer as the last used one; false when there is no active membership. */
  touchLastUsed(organizerId: string, personId: string): Promise<boolean>;
  /** U3. Every active membership of the person, with its role and organizer kind (BR12.2). */
  listActiveOf(personId: string): Promise<ActiveMembershipRecord[]>;
  /** U3. Active members of the organizer, by joining date (T12, NFR10.7). */
  listActiveMembers(organizerId: string): Promise<ActiveMemberRecord[]>;
  /** U3. How many active members the organizer has. */
  countActive(organizerId: string): Promise<number>;
  /** U3. The given memberships of the organizer, ended ones included; others are ignored. */
  findLabels(
    organizerId: string,
    membershipIds: readonly string[],
  ): Promise<MembershipLabelRecord[]>;
  /** U3. Whether the email is the verified email of an active member (app.is_member_email). */
  isMemberEmail(organizerId: string, email: string): Promise<boolean>;
  /** U3. Ends a membership (app.end_membership); false when it had already ended. */
  end(membershipId: string, reason: EndReason): Promise<boolean>;
  /** U3. Hands the caller's ownership to the oldest active member; the new owner, or null. */
  transferOwnership(organizerId: string): Promise<string | null>;
}

const activeColumns = {
  organizerId: membership.organizerId,
  membershipId: membership.id,
  role: membership.role,
  organizerKind: organizer.kind,
};

export function createMembershipRepository(tx: PersonTx): MembershipRepository {
  return {
    async createOwner({ membershipId, organizerId, personId }) {
      // No RETURNING: the new row is readable only once the membership exists for the policy.
      // The name is copied from the profile by the membership_copy_display_name trigger.
      await tx.insert(membership).values({
        id: membershipId,
        organizerId,
        personId,
        role: "owner",
        status: "active",
      });
    },

    async findActive(organizerId, personId) {
      const rows = await tx
        .select(activeColumns)
        .from(membership)
        .innerJoin(organizer, eq(organizer.id, membership.organizerId))
        .where(
          and(
            eq(membership.organizerId, organizerId),
            eq(membership.personId, personId),
            eq(membership.status, "active"),
          ),
        )
        .limit(1);
      return rows[0] ?? null;
    },

    async listActiveUsage(personId) {
      return tx
        .select({
          organizerId: membership.organizerId,
          organizerKind: organizer.kind,
          lastUsedAt: membership.lastUsedAt,
        })
        .from(membership)
        .innerJoin(organizer, eq(organizer.id, membership.organizerId))
        .where(and(eq(membership.personId, personId), eq(membership.status, "active")));
    },

    async touchLastUsed(organizerId, personId) {
      const rows = await tx
        .update(membership)
        .set({ lastUsedAt: sql`now()` })
        .where(
          and(
            eq(membership.organizerId, organizerId),
            eq(membership.personId, personId),
            eq(membership.status, "active"),
          ),
        )
        .returning({ id: membership.id });
      return rows.length > 0;
    },

    async listActiveOf(personId) {
      return tx
        .select(activeColumns)
        .from(membership)
        .innerJoin(organizer, eq(organizer.id, membership.organizerId))
        .where(and(eq(membership.personId, personId), eq(membership.status, "active")))
        .orderBy(asc(membership.joinedAt), asc(membership.id));
    },

    async listActiveMembers(organizerId) {
      const rows = await tx
        .select({
          membershipId: membership.id,
          displayName: membership.displayName,
          role: membership.role,
          joinedAt: membership.joinedAt,
        })
        .from(membership)
        .where(and(eq(membership.organizerId, organizerId), eq(membership.status, "active")))
        .orderBy(asc(membership.joinedAt), asc(membership.id));
      // An active membership always has a name (membership_active_has_person).
      return rows.map((row) => ({ ...row, displayName: row.displayName ?? "" }));
    },

    async countActive(organizerId) {
      const rows = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(membership)
        .where(and(eq(membership.organizerId, organizerId), eq(membership.status, "active")));
      return rows[0]?.count ?? 0;
    },

    async findLabels(organizerId, membershipIds) {
      if (membershipIds.length === 0) return [];
      return tx
        .select({
          membershipId: membership.id,
          status: membership.status,
          displayName: membership.displayName,
        })
        .from(membership)
        .where(
          and(eq(membership.organizerId, organizerId), inArray(membership.id, [...membershipIds])),
        );
    },

    async isMemberEmail(organizerId, email) {
      const rows = await tx.execute<{ answer: boolean }>(
        sql`select app.is_member_email(${organizerId}::uuid, ${email}) as answer`,
      );
      return rows[0]?.answer === true;
    },

    async end(membershipId, reason) {
      const rows = await tx.execute<{ ended: boolean }>(
        sql`select app.end_membership(${membershipId}::uuid, ${reason}) as ended`,
      );
      return rows[0]?.ended === true;
    },

    async transferOwnership(organizerId) {
      const rows = await tx.execute<{ next: string | null }>(
        sql`select app.transfer_ownership_on_exit(${organizerId}::uuid) as next`,
      );
      return rows[0]?.next ?? null;
    },
  };
}
