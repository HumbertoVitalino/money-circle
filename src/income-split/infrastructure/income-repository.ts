// IncomeSplit infrastructure: MonthlyIncome repository over `app.monthly_income`, inside the
// person's transaction. Row Level Security lets the person read and write only the incomes of her
// own active membership (NFR3.26, NFR3.27): this repository never sees another member's income.
// The write is one upsert on (membership_id, month), so two sends of the same month never
// duplicate (NFR9.27, NFR1.22). `reported_at` and `updated_at` take their defaults: the person has
// no privilege to write `reported_at`, which breaks the ties of BR20.8.
import { and, eq, inArray, sql } from "drizzle-orm";
import type { PersonTx } from "@/platform/db/person-transaction";
import { monthlyIncome } from "@/platform/db/schema";

export interface IncomeRecord {
  incomeId: string;
  organizerId: string;
  membershipId: string;
  month: string;
  amountCents: number;
  reportedAt: string;
  updatedAt: string;
}

export interface NewIncome {
  organizerId: string;
  membershipId: string;
  month: string;
  amountCents: number;
}

export interface IncomeRepository {
  /** The caller's own incomes of the given months (BR20.4: the month and the one before). */
  findOwn(membershipId: string, months: string[]): Promise<IncomeRecord[]>;
  /** INSERT … ON CONFLICT (membership_id, month) DO UPDATE: the amount and `updated_at`. */
  save(input: NewIncome): Promise<IncomeRecord>;
}

const columns = {
  incomeId: monthlyIncome.id,
  organizerId: monthlyIncome.organizerId,
  membershipId: monthlyIncome.membershipId,
  month: monthlyIncome.month,
  amountCents: monthlyIncome.amountCents,
  reportedAt: monthlyIncome.reportedAt,
  updatedAt: monthlyIncome.updatedAt,
};

interface IncomeRow extends Record<string, unknown> {
  income_id: string;
  organizer_id: string;
  membership_id: string;
  month: string;
  amount_cents: number;
  reported_at: string;
  updated_at: string;
}

export function createIncomeRepository(tx: PersonTx): IncomeRepository {
  return {
    async findOwn(membershipId, months) {
      if (months.length === 0) return [];
      return tx
        .select(columns)
        .from(monthlyIncome)
        .where(
          and(eq(monthlyIncome.membershipId, membershipId), inArray(monthlyIncome.month, months)),
        )
        .orderBy(monthlyIncome.month);
    },

    async save(input) {
      // Raw SQL: the insert lists only the columns the person may write (column privileges).
      const rows = await tx.execute<IncomeRow>(sql`
        insert into app.monthly_income (organizer_id, membership_id, month, amount_cents)
        values (${input.organizerId}::uuid, ${input.membershipId}::uuid, ${input.month},
                ${input.amountCents})
        on conflict (membership_id, month)
        do update set amount_cents = excluded.amount_cents, updated_at = now()
        returning id as income_id, organizer_id, membership_id, month, amount_cents,
                  reported_at::text as reported_at, updated_at::text as updated_at`);
      const row = rows[0];
      if (!row) throw new Error("monthly_income upsert returned no row");
      return {
        incomeId: row.income_id,
        organizerId: row.organizer_id,
        membershipId: row.membership_id,
        month: row.month,
        amountCents: Number(row.amount_cents),
        reportedAt: row.reported_at,
        updatedAt: row.updated_at,
      };
    },
  };
}
