// Account infrastructure: UserProfile repository over the `app.user_profile` table, always
// inside the person's transaction (RLS: only the person herself).
import { eq } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";
import { userProfile } from "@/platform/db/schema";

export interface UserProfileRecord {
  personId: string;
  displayName: string;
  email: string;
  activatedAt: Date | null;
  createdAt: Date;
}

export interface NewActivatedProfile {
  personId: string;
  displayName: string;
  email: string;
  activatedAt: Date;
}

export interface UserProfileRepository {
  /**
   * INSERT … ON CONFLICT DO NOTHING RETURNING: true only for the call that wrote
   * the profile. A collision never aborts the transaction (security-design §3, NFR9.3).
   */
  insertActivated(profile: NewActivatedProfile): Promise<boolean>;
  findByPersonId(personId: string): Promise<UserProfileRecord | null>;
}

export function createUserProfileRepository(tx: PersonTx): UserProfileRepository {
  return {
    async insertActivated(profile) {
      const rows = await tx
        .insert(userProfile)
        .values(profile)
        // No conflict target: with two simultaneous activations the losing insert can hit the
        // email unique index first, and a targeted ON CONFLICT (person_id) would then abort the
        // transaction. Every unique index of the table must be an arbiter (NFR3.6, NFR9.3).
        .onConflictDoNothing()
        .returning({ personId: userProfile.personId });
      return rows.length === 1;
    },

    async findByPersonId(personId) {
      const rows = await tx
        .select()
        .from(userProfile)
        .where(eq(userProfile.personId, personId))
        .limit(1);
      return rows[0] ?? null;
    },
  };
}
