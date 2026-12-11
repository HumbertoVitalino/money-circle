// IncomeSplit infrastructure: IncomeSharingSettings repository over
// `app.income_sharing_settings`, inside the person's transaction. Row Level Security lets the
// person read, create and change only the preference of her own active membership (BR3.2). The
// row exists only with the consent (BR3.1), whose moment `consent_accepted_at` is the column's
// default, the server's clock: the person has no privilege to write it. It is deleted only by
// app.freeze_split_on_exit (the consent withdrawal and the exits) or the organizer cleanup.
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
  /** The caller's own preference, or null without consent. */
  findOwn(membershipId: string): Promise<SharingSettingsRecord | null>;
  /**
   * BR3.1: gives the consent with the visibility "proportion" and the server's time. False when
   * it already existed (nothing changes) or the membership is not the caller's active one.
   */
  giveConsent(input: { membershipId: string; organizerId: string }): Promise<boolean>;
  /** BR3.2; false when no row of the caller was visible to change. */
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

    async giveConsent(input) {
      // Raw SQL: only the columns the person may write (column privileges).
      const rows = await tx.execute<{ membership_id: string }>(sql`
        insert into app.income_sharing_settings (membership_id, organizer_id, visibility)
        values (${input.membershipId}::uuid, ${input.organizerId}::uuid, 'proportion')
        on conflict (membership_id) do nothing
        returning membership_id`);
      return rows.length > 0;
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
