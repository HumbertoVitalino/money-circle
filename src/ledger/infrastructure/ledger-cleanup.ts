// Ledger infrastructure: the OrganizerDeleted cleanup, through the restricted function
// app.delete_organizer_ledger, inside the publisher's transaction (BR18.1, NFR3.21). The function
// checks by itself that the caller is the active owner; a refusal raises an error that rolls the
// whole deletion back, and repeating it finds nothing to delete (NFR9.21).
import { sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";

export interface LedgerCleanup {
  /** Deletes the transactions, series and purchases of the organizer. */
  deleteOrganizerLedger(organizerId: string): Promise<void>;
}

export function createLedgerCleanup(tx: PersonTx): LedgerCleanup {
  return {
    async deleteOrganizerLedger(organizerId) {
      await tx.execute(sql`select app.delete_organizer_ledger(${organizerId}::uuid)`);
    },
  };
}
