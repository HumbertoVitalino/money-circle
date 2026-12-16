// Organizers infrastructure: Invitation repository over `app.invitation`, inside the person's
// transaction (RLS: active members read, invite in their own name into a shared organizer,
// renew the code and dates, and delete). The invited email is kept only while the invitation
// is pending (BR10.8, NFR7.7); the code itself is never stored, only its SHA-256 (NFR3.15).
import { and, asc, eq, lte, sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";
import { invitation } from "@/platform/db/schema";

export interface InvitationRecord {
  invitationId: string;
  organizerId: string;
  invitedEmail: string;
  sentAt: Date;
  expiresAt: Date;
}

export interface NewInvitation {
  invitationId: string;
  organizerId: string;
  invitedEmail: string;
  invitedByMembershipId: string;
  tokenHash: string;
  sentAt: Date;
  expiresAt: Date;
}

/** Answer of app.accept_invitation (u3_organizers_security migration). */
export type AcceptOutcome =
  | { outcome: "accepted" | "already_member"; organizerId: string }
  | { outcome: "other_email"; invitedEmail: string }
  | { outcome: "expired" | "not_found" };

export interface InvitationRepository {
  /** Pending invitations of the organizer, oldest sending first. */
  listPending(organizerId: string): Promise<InvitationRecord[]>;
  findById(organizerId: string, invitationId: string): Promise<InvitationRecord | null>;
  findByEmail(organizerId: string, invitedEmail: string): Promise<InvitationRecord | null>;
  /**
   * INSERT … ON CONFLICT (organizer_id, invited_email) DO NOTHING: false when a pending
   * invitation to that email appeared meanwhile; the transaction stays valid (NFR9.14).
   */
  insert(input: NewInvitation): Promise<boolean>;
  /** A new code and new dates (BR10.2); false when the invitation is not there any more. */
  renew(input: {
    organizerId: string;
    invitationId: string;
    tokenHash: string;
    sentAt: Date;
    expiresAt: Date;
  }): Promise<boolean>;
  /** Deletes one invitation (BR10.3); false when it is not there. */
  delete(organizerId: string, invitationId: string): Promise<boolean>;
  /** Deletes the expired invitations of the organizer (BR10.8); how many. */
  deleteExpired(organizerId: string, now: Date): Promise<number>;
  /** Accepts the invitation of the code hash for the caller (app.accept_invitation). */
  accept(tokenHash: string): Promise<AcceptOutcome>;
  /** Deletes the pending invitations to the caller's own email (app.delete_my_pending_invitations). */
  deleteMine(): Promise<number>;
}

const columns = {
  invitationId: invitation.id,
  organizerId: invitation.organizerId,
  invitedEmail: invitation.invitedEmail,
  sentAt: invitation.sentAt,
  expiresAt: invitation.expiresAt,
};

export function createInvitationRepository(tx: PersonTx): InvitationRepository {
  return {
    async listPending(organizerId) {
      return tx
        .select(columns)
        .from(invitation)
        .where(eq(invitation.organizerId, organizerId))
        .orderBy(asc(invitation.sentAt), asc(invitation.id));
    },

    async findById(organizerId, invitationId) {
      const rows = await tx
        .select(columns)
        .from(invitation)
        .where(and(eq(invitation.organizerId, organizerId), eq(invitation.id, invitationId)))
        .limit(1);
      return rows[0] ?? null;
    },

    async findByEmail(organizerId, invitedEmail) {
      const rows = await tx
        .select(columns)
        .from(invitation)
        .where(
          and(eq(invitation.organizerId, organizerId), eq(invitation.invitedEmail, invitedEmail)),
        )
        .limit(1);
      return rows[0] ?? null;
    },

    async insert(input) {
      const rows = await tx
        .insert(invitation)
        .values({
          id: input.invitationId,
          organizerId: input.organizerId,
          invitedEmail: input.invitedEmail,
          invitedByMembershipId: input.invitedByMembershipId,
          tokenHash: input.tokenHash,
          sentAt: input.sentAt,
          expiresAt: input.expiresAt,
        })
        .onConflictDoNothing({ target: [invitation.organizerId, invitation.invitedEmail] })
        .returning({ id: invitation.id });
      return rows.length === 1;
    },

    async renew({ organizerId, invitationId, tokenHash, sentAt, expiresAt }) {
      const rows = await tx
        .update(invitation)
        .set({ tokenHash, sentAt, expiresAt })
        .where(and(eq(invitation.organizerId, organizerId), eq(invitation.id, invitationId)))
        .returning({ id: invitation.id });
      return rows.length === 1;
    },

    async delete(organizerId, invitationId) {
      const rows = await tx
        .delete(invitation)
        .where(and(eq(invitation.organizerId, organizerId), eq(invitation.id, invitationId)))
        .returning({ id: invitation.id });
      return rows.length === 1;
    },

    async deleteExpired(organizerId, now) {
      const rows = await tx
        .delete(invitation)
        .where(and(eq(invitation.organizerId, organizerId), lte(invitation.expiresAt, now)))
        .returning({ id: invitation.id });
      return rows.length;
    },

    async accept(tokenHash) {
      const rows = await tx.execute<{ result: AcceptOutcome }>(
        sql`select app.accept_invitation(${tokenHash}) as result`,
      );
      const result = rows[0]?.result;
      if (!result || typeof result !== "object") {
        throw new Error("accept_invitation returned no outcome");
      }
      return result;
    },

    async deleteMine() {
      const rows = await tx.execute<{ count: number }>(
        sql`select app.delete_my_pending_invitations() as count`,
      );
      return rows[0]?.count ?? 0;
    },
  };
}
