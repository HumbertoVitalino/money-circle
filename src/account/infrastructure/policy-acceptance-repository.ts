// Account infrastructure: PolicyAcceptance over `app.policy_acceptance`, always inside the
// person's transaction (RLS: only the person herself reads and writes; no UPDATE or DELETE,
// security-design §3). Only the deletion function removes the rows.
import { desc, eq, sql } from "drizzle-orm";
import type { AcceptanceChannel, NewPolicyAcceptance } from "@/account/domain/policy-acceptance";
import type { PersonTx } from "@/platform/db/person-transaction";
import { policyAcceptance } from "@/platform/db/schema";

export interface PolicyAcceptanceRecord {
  acceptanceId: string;
  personId: string;
  policyVersion: string;
  termsVersion: string;
  acceptedAt: Date;
  channel: AcceptanceChannel;
}

export interface PolicyAcceptanceRepository {
  /**
   * Appends an acceptance; accepting the same versions again writes nothing (unique
   * person + versions). True only when a row was written.
   */
  insert(personId: string, acceptance: NewPolicyAcceptance): Promise<boolean>;
  /** The acceptance that counts: the most recent one (entities.md). */
  findLatest(personId: string): Promise<PolicyAcceptanceRecord | null>;
}

export function createPolicyAcceptanceRepository(tx: PersonTx): PolicyAcceptanceRepository {
  return {
    async insert(personId, acceptance) {
      // Raw SQL: the insert lists only the columns the person may write (column privileges,
      // as in U6); `id` takes its default.
      const rows = await tx.execute<{ id: string }>(sql`
        insert into app.policy_acceptance
          (person_id, policy_version, terms_version, accepted_at, channel)
        values (${personId}::uuid, ${acceptance.policyVersion}, ${acceptance.termsVersion},
                ${acceptance.acceptedAt.toISOString()}::timestamptz, ${acceptance.channel})
        on conflict (person_id, policy_version, terms_version) do nothing
        returning id`);
      return rows.length === 1;
    },

    async findLatest(personId) {
      const rows = await tx
        .select()
        .from(policyAcceptance)
        .where(eq(policyAcceptance.personId, personId))
        .orderBy(desc(policyAcceptance.acceptedAt))
        .limit(1);
      const row = rows[0];
      if (!row) return null;
      return {
        acceptanceId: row.id,
        personId: row.personId,
        policyVersion: row.policyVersion,
        termsVersion: row.termsVersion,
        acceptedAt: row.acceptedAt,
        channel: row.channel,
      };
    },
  };
}
