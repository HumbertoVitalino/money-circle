// Account infrastructure: the restricted functions of the account deletion (security-design §6,
// §7), called inside the person's transaction with the live session. They always act on
// auth.uid() and never receive an identifier.
import { sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";

export interface AccountDeletionRepository {
  /** app.lock_my_account(): locks the person's row in auth.users; false when it no longer exists. */
  lockMine(): Promise<boolean>;
  /**
   * app.delete_my_account(): acceptances, profile, the deletion log entry and auth.users (with
   * identities, sessions and refresh tokens by cascade). Requires the AccountDeleted reaction of
   * Organizers (U3) to have run in this transaction.
   */
  deleteMine(): Promise<void>;
  /** app.delete_my_unactivated_account(): removes the caller only while she has no profile. */
  deleteMineUnactivated(): Promise<boolean>;
}

export function createAccountDeletionRepository(tx: PersonTx): AccountDeletionRepository {
  return {
    async lockMine() {
      const rows = await tx.execute<{ locked: boolean }>(
        sql`select app.lock_my_account() as locked`,
      );
      return rows[0]?.locked === true;
    },

    async deleteMine() {
      await tx.execute(sql`select app.delete_my_account()`);
    },

    async deleteMineUnactivated() {
      const rows = await tx.execute<{ removed: boolean }>(
        sql`select app.delete_my_unactivated_account() as removed`,
      );
      return rows[0]?.removed === true;
    },
  };
}
