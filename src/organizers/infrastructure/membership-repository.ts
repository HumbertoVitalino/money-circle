// Organizers infrastructure: Membership repository over `app.membership`, inside the person's
// transaction. Column privileges let the person change only `last_used_at`.
import { and, eq, sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";
import { membership, organizer } from "@/platform/db/schema";
import type { OrganizerKind } from "./organizer-repository";

export interface ActiveMembershipRecord {
  organizerId: string;
  membershipId: string;
  role: "owner" | "member";
  organizerKind: OrganizerKind;
}

export interface MembershipUsageRecord {
  organizerId: string;
  organizerKind: OrganizerKind;
  lastUsedAt: Date | null;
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
}

export function createMembershipRepository(tx: PersonTx): MembershipRepository {
  return {
    async createOwner({ membershipId, organizerId, personId }) {
      // No RETURNING: the new row is readable only once the membership exists for the policy.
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
        .select({
          organizerId: membership.organizerId,
          membershipId: membership.id,
          role: membership.role,
          organizerKind: organizer.kind,
        })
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
  };
}
