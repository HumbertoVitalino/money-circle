// PersonalBalance infrastructure (intent 261206, U4; ADR-012): the stored monthly summary of the
// caller, always inside the person's transaction. It is read through app.my_balance_summary and
// written through app.save_my_balance_summary, which writes only when no invalidation mark was
// committed after the read (`version`, the snapshot of the read; plan Step 22) and never the
// current month. The cents travel as text in the JSON and pass
// through centsFromDb, so a value outside the safe integer range is an error and never a rounded
// number (NFR3.24). The write runs in a savepoint: a failure undoes only the write, never the
// person's transaction, and is thrown to the caller, who logs it (balance.summary_save_failed).
import { sql } from "drizzle-orm";
import { z } from "zod";
import type { StoredMonth } from "@/personal-balance/domain/summary";
import type { PersonTx } from "@/platform/db/person-transaction";
import { centsFromDb } from "@/shared-kernel/money";

export interface BalanceSummary {
  /** The first month to compute again; null when nothing is invalidated. */
  fromMonth: string | null;
  /**
   * The database snapshot of the read (`xmin:xmax:xip`); the write carries it, so it consumes only
   * the invalidation marks the read saw.
   */
  version: string;
  /** The stored months before the month asked, oldest first. */
  months: StoredMonth[];
}

export interface BalanceSummaryRepository {
  /** app.my_balance_summary: the stored months before `month`. */
  read(month: string): Promise<BalanceSummary>;
  /** app.save_my_balance_summary: false when something changed since the read. */
  save(version: string, months: readonly StoredMonth[]): Promise<boolean>;
  /** Contract 15: only inside the reaction to AccountDeleted. */
  deleteOnAccountDeletion(): Promise<void>;
}

export class UnexpectedSummaryAnswerError extends Error {
  override readonly name = "UnexpectedSummaryAnswerError";
  constructor() {
    super("app.my_balance_summary answered an unexpected shape");
  }
}

const monthText = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const centsText = z
  .string()
  .regex(/^-?\d+$/)
  .transform((value, ctx) => {
    const parsed = centsFromDb(value);
    if (!parsed.ok) {
      ctx.addIssue({ code: "custom", message: "overflow" });
      return z.NEVER;
    }
    return parsed.cents;
  });

/** A pg_snapshot as text: `xmin:xmax:` followed by the in-progress ids, comma separated. */
const snapshotText = z.string().regex(/^\d{1,20}:\d{1,20}:(\d{1,20}(,\d{1,20})*)?$/);

const summaryAnswer = z.strictObject({
  fromMonth: monthText.nullable(),
  version: snapshotText,
  months: z.array(
    z.strictObject({
      month: monthText,
      incomeCents: centsText,
      myExpensesCents: centsText,
      closingCents: centsText,
      organizers: z.array(
        z.strictObject({
          organizerId: z.uuid(),
          myShareCents: centsText,
          splitStatus: z.enum([
            "frozen",
            "no-split",
            "waiting",
            "complete",
            "left-unsettled",
            "none",
          ]),
          left: z.boolean(),
        }),
      ),
    }),
  ),
});

/** Parses the jsonb of app.my_balance_summary; exported for the tests of the boundary. */
export function parseBalanceSummary(value: unknown): BalanceSummary {
  let json = value;
  if (typeof value === "string") {
    try {
      json = JSON.parse(value) as unknown;
    } catch {
      throw new UnexpectedSummaryAnswerError();
    }
  }
  const parsed = summaryAnswer.safeParse(json);
  if (!parsed.success) throw new UnexpectedSummaryAnswerError();
  return parsed.data;
}

/** The JSON app.save_my_balance_summary receives: every amount as text. */
export function summaryPayload(months: readonly StoredMonth[]): string {
  return JSON.stringify(
    months.map((m) => ({
      month: m.month,
      incomeCents: String(m.incomeCents),
      myExpensesCents: String(m.myExpensesCents),
      closingCents: String(m.closingCents),
      organizers: m.organizers.map((o) => ({
        organizerId: o.organizerId,
        myShareCents: String(o.myShareCents),
        splitStatus: o.splitStatus,
        left: o.left,
      })),
    })),
  );
}

export function createBalanceSummaryRepository(tx: PersonTx): BalanceSummaryRepository {
  return {
    async read(month) {
      const rows = await tx.execute<{ summary: unknown }>(
        sql`select app.my_balance_summary(${month}) as summary`,
      );
      return parseBalanceSummary(rows[0]?.summary);
    },

    async save(version, months) {
      return tx.transaction(async (savepoint) => {
        const rows = await savepoint.execute<{ saved: boolean }>(
          sql`select app.save_my_balance_summary(${version}::text, ${summaryPayload(months)}::jsonb) as saved`,
        );
        return rows[0]?.saved === true;
      });
    },

    async deleteOnAccountDeletion() {
      // Not translated: any failure undoes the whole account deletion (NFR3.33).
      await tx.execute(sql`select app.delete_my_balance_summary_on_account_deletion()`);
    },
  };
}
