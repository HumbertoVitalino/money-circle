// IncomeSplit infrastructure: IncomeSharingSettings repository over
// `app.income_sharing_settings`, inside the person's transaction. Row Level Security lets the
// person read, create and change only her own preference (NFR3.27). The row exists only with the
// consent (Q3), whose moment `consent_accepted_at` is the column's default: the person has no
// privilege to write it. It is deleted only by app.withdraw_income_consent or the cleanups.
import { eq, sql } from "drizzle-orm";
import type { IncomeVisibility } from "@/income-split/domain/income";
import type { PersonTx } from "@/platform/db/person-transaction";
import { incomeSharingSettings } from "@/platform/db/schema";

export interface SharingSettingsRecord {
  membershipId: string;
  organizerId: string;
  visibility: IncomeVisibility;
  consentAcceptedAt: Date;
}

export interface SharingSettingsRepository {
  /** The caller's own preference, or null before her first consent. */
  findOwn(membershipId: string): Promise<SharingSettingsRecord | null>;
  /** Records the consent with the chosen visibility (BR20.6); nothing when it already exists. */
  create(input: {
    membershipId: string;
    organizerId: string;
    visibility: IncomeVisibility;
  }): Promise<void>;
  /** BR20.5; false when no row of the caller was visible to change. */
  updateVisibility(membershipId: string, visibility: IncomeVisibility): Promise<boolean>;
}

const columns = {
  membershipId: incomeSharingSettings.membershipId,
  organizerId: incomeSharingSettings.organizerId,
  visibility: incomeSharingSettings.visibility,
  consentAcceptedAt: incomeSharingSettings.consentAcceptedAt,
};

export function createSharingSettingsRepository(tx: PersonTx): SharingSettingsRepository {
  return {
    async findOwn(membershipId) {
      const rows = await tx
        .select(columns)
        .from(incomeSharingSettings)
        .where(eq(incomeSharingSettings.membershipId, membershipId))
        .limit(1);
      return rows[0] ?? null;
    },

    async create(input) {
      // Raw SQL: only the columns the person may write (column privileges).
      await tx.execute(sql`
        insert into app.income_sharing_settings (membership_id, organizer_id, visibility)
        values (${input.membershipId}::uuid, ${input.organizerId}::uuid, ${input.visibility})
        on conflict (membership_id) do nothing`);
    },

    async updateVisibility(membershipId, visibility) {
      const rows = await tx
        .update(incomeSharingSettings)
        .set({ visibility })
        .where(eq(incomeSharingSettings.membershipId, membershipId))
        .returning({ membershipId: incomeSharingSettings.membershipId });
      return rows.length > 0;
    },
  };
}
