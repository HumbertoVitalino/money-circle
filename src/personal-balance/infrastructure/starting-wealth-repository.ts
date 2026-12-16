// PersonalBalance infrastructure (intent 261206, U4): the starting wealth of the caller, always
// inside the person's transaction. The row is read under RLS (only the person herself, NFR2.21);
// it is written only through app.set_my_starting_wealth and deleted only through
// app.delete_my_starting_wealth_on_account_deletion (contract 15). The cents arrive as `bigint`
// text and pass through centsFromDb, so a value outside the safe integer range is an error and
// never a rounded number (NFR3.24).
import { sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";
import { centsFromDb } from "@/shared-kernel/money";

export interface StartingWealthRecord {
  amountCents: number;
  /** "YYYY-MM": the month the balance starts (BR1.2). */
  startMonth: string;
}

export interface SavedStartingWealth extends StartingWealthRecord {
  /** True on the first write; false when only the value changed (NFR7.18). */
  created: boolean;
}

export interface StartingWealthRepository {
  /** The caller's row, or null when she has not informed it yet. */
  find(): Promise<StartingWealthRecord | null>;
  /** app.set_my_starting_wealth; the database refuses a value out of range (22023). */
  save(amountCents: number): Promise<SavedStartingWealth>;
  /** Contract 15: only inside the reaction to AccountDeleted. */
  deleteOnAccountDeletion(): Promise<void>;
}

export class UnexpectedWealthRowError extends Error {
  override readonly name = "UnexpectedWealthRowError";
  constructor() {
    super("app.starting_wealth answered an unexpected row");
  }
}

interface RawWealthRow extends Record<string, unknown> {
  amount_cents: string;
  start_month: string;
  created?: boolean;
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

function parseRow(row: RawWealthRow): StartingWealthRecord {
  const amount = centsFromDb(row.amount_cents);
  if (!amount.ok || amount.cents < 0 || !MONTH.test(row.start_month)) {
    throw new UnexpectedWealthRowError();
  }
  return { amountCents: amount.cents, startMonth: row.start_month };
}

export function createStartingWealthRepository(tx: PersonTx): StartingWealthRepository {
  return {
    async find() {
      const rows = await tx.execute<RawWealthRow>(
        sql`select amount_cents::text as amount_cents, to_char(start_month, 'YYYY-MM') as start_month
            from app.starting_wealth
            where person_id = (select auth.uid())`,
      );
      const row = rows[0];
      return row ? parseRow(row) : null;
    },

    async save(amountCents) {
      const rows = await tx.execute<RawWealthRow>(
        sql`select amount_cents::text as amount_cents, to_char(start_month, 'YYYY-MM') as start_month,
                   created
            from app.set_my_starting_wealth(${amountCents}::bigint)`,
      );
      const row = rows[0];
      if (!row || typeof row.created !== "boolean") throw new UnexpectedWealthRowError();
      return { ...parseRow(row), created: row.created };
    },

    async deleteOnAccountDeletion() {
      // Not translated: any failure undoes the whole account deletion (NFR3.33).
      await tx.execute(sql`select app.delete_my_starting_wealth_on_account_deletion()`);
    },
  };
}
