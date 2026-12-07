// PersonalIncome infrastructure: the IncomeSource repository over `app.income_source` and
// `app.income_source_amount` (intent 261206, U1), only inside the person's transaction
// (withPersonTransaction). Row Level Security lets the person read and write only her own sources
// and amounts (BR5.1, NFR2.1); a source of another person is simply not found.
//
// Every write takes the per-person lock first (BR2.8): `select ... from app.user_profile ... for
// no key update`, never `for update`, so the foreign keys that take `for key share` on the
// profile (membership, card, organizer) never wait for it. When the profile row is gone (an
// account deletion under way) the write fails with MissingProfileError instead of writing.
// Months travel as "YYYY-MM" and are stored as the first day of the month.
import { type SQL, sql } from "drizzle-orm";
import type { IncomeSource, IncomeSourceAmount } from "@/personal-income/domain/income-source";
import type { PersonTx } from "@/platform/db/person-transaction";
import type { MonthRef } from "@/shared-kernel/month-ref";

/** SQLSTATE of the refusal: the person's profile row no longer exists. */
export const MISSING_PROFILE_SQLSTATE = "42501";

/** The person's profile row is gone (account deletion under way): nothing was written. */
export class MissingProfileError extends Error {
  override readonly name = "MissingProfileError";
  readonly code = MISSING_PROFILE_SQLSTATE;
  constructor() {
    super("The person's profile no longer exists");
  }
}

export interface IncomeSourceRepository {
  /** The person of the transaction (auth.uid()), to check who an event is about. */
  callerPersonId(): Promise<string | null>;
  /** BR2.8: the per-person lock, until the end of the transaction. */
  lockMine(): Promise<void>;
  /** Every source of the person and every amount row of them. */
  listMine(): Promise<{ sources: IncomeSource[]; amounts: IncomeSourceAmount[] }>;
  findMine(sourceId: string): Promise<IncomeSource | null>;
  /** BR1.4: sources without an end, or ending in `currentMonth` or later. */
  countOpen(currentMonth: MonthRef): Promise<number>;
  /** The source and its first amount row, from the start month (BR1.3). */
  create(input: { name: string; startMonth: MonthRef; amountCents: number }): Promise<IncomeSource>;
  /** BR1.6, NFR3.6: one row per source and month; the same month replaces it. */
  setAmount(sourceId: string, fromMonth: MonthRef, amountCents: number): Promise<boolean>;
  /** BR1.7: the last month it counts. */
  setEnd(sourceId: string, endMonth: MonthRef): Promise<boolean>;
  /** BR1.8: the source and, by cascade, all its amounts. */
  delete(sourceId: string): Promise<boolean>;
  /**
   * BR5.4, contract 15: every source and amount of the person, through
   * app.delete_my_income_on_account_deletion, only inside an account deletion (the transaction
   * marked with `app.account_deleting`); outside it the database refuses with 42501.
   */
  deleteAllMine(): Promise<void>;
  /** BR1.9: the income of each month in [from, to] with a source in force, in one query. */
  monthTotals(from: MonthRef, to: MonthRef): Promise<{ month: MonthRef; totalCents: number }[]>;
}

const toDate = (month: MonthRef) => `${month}-01`;
const toMonth = (date: string) => date.slice(0, 7);

interface SourceRow extends Record<string, unknown> {
  id: string;
  name: string;
  start_month: string;
  end_month: string | null;
}

function sourceOf(row: SourceRow): IncomeSource {
  return {
    sourceId: row.id,
    name: row.name,
    startMonth: toMonth(row.start_month),
    endMonth: row.end_month === null ? null : toMonth(row.end_month),
  };
}

// The three reads of NFR1.2, exported for the plan test of NFR1.6 (index on the person for the
// sources, on (source, from_month) for the amount in force; never a sequential scan).

/** The person's sources (Row Level Security keeps only hers). */
export function buildListSourcesQuery(): SQL {
  return sql`
    select id, name, start_month::text as start_month, end_month::text as end_month
    from app.income_source
    order by start_month, created_at, id`;
}

/**
 * Every amount row of the person's sources. Row Level Security alone would keep only hers, but by
 * filtering every amount of every person against her sources; the join from her sources lets the
 * amounts be read by the (source, from_month) key, source by source (NFR1.6).
 */
export function buildListAmountsQuery(): SQL {
  return sql`
    select a.source_id, a.from_month::text as from_month, a.amount_cents::text as amount_cents
    from app.income_source s
    join app.income_source_amount a on a.source_id = s.id
    where s.person_id = (select auth.uid())
    order by a.source_id, a.from_month`;
}

/** BR1.5, BR1.9: per month in [from, to], the sum of the amount in force of each source. */
export function buildMonthTotalsQuery(from: MonthRef, to: MonthRef): SQL {
  return sql`
    select m.month_start::date::text as month, sum(a.amount_cents)::text as total_cents
    from app.income_source s
    cross join lateral generate_series(
      greatest(s.start_month, ${toDate(from)}::date)::timestamp,
      least(coalesce(s.end_month, ${toDate(to)}::date), ${toDate(to)}::date)::timestamp,
      interval '1 month'
    ) as m(month_start)
    cross join lateral (
      select x.amount_cents from app.income_source_amount x
      where x.source_id = s.id and x.from_month <= m.month_start::date
      order by x.from_month desc limit 1
    ) as a
    group by m.month_start
    order by m.month_start`;
}

export function createIncomeSourceRepository(tx: PersonTx): IncomeSourceRepository {
  async function lockMine(): Promise<void> {
    const rows = await tx.execute<{ locked: number }>(sql`
      select 1 as locked from app.user_profile
      where person_id = (select auth.uid())
      for no key update`);
    if (rows.length === 0) throw new MissingProfileError();
  }

  return {
    async callerPersonId() {
      const rows = await tx.execute<{ person_id: string | null }>(
        sql`select (select auth.uid())::text as person_id`,
      );
      return rows[0]?.person_id ?? null;
    },

    lockMine,

    async listMine() {
      const sources = await tx.execute<SourceRow>(buildListSourcesQuery());
      const amounts = await tx.execute<{
        source_id: string;
        from_month: string;
        amount_cents: string;
      }>(buildListAmountsQuery());
      return {
        sources: sources.map(sourceOf),
        amounts: amounts.map((a) => ({
          sourceId: a.source_id,
          fromMonth: toMonth(a.from_month),
          amountCents: Number(a.amount_cents),
        })),
      };
    },

    async findMine(sourceId) {
      const rows = await tx.execute<SourceRow>(sql`
        select id, name, start_month::text as start_month, end_month::text as end_month
        from app.income_source where id = ${sourceId}::uuid`);
      const row = rows[0];
      return row ? sourceOf(row) : null;
    },

    async countOpen(currentMonth) {
      const rows = await tx.execute<{ open: number }>(sql`
        select count(*)::int as open from app.income_source
        where end_month is null or end_month >= ${toDate(currentMonth)}::date`);
      return Number(rows[0]?.open ?? 0);
    },

    async create(input) {
      await lockMine();
      // Raw SQL: only the columns the person may write (column privileges).
      const rows = await tx.execute<SourceRow>(sql`
        insert into app.income_source (person_id, name, start_month)
        values ((select auth.uid()), ${input.name}, ${toDate(input.startMonth)}::date)
        returning id, name, start_month::text as start_month, end_month::text as end_month`);
      const row = rows[0];
      if (!row) throw new Error("income_source insert returned no row");
      await tx.execute(sql`
        insert into app.income_source_amount (source_id, from_month, amount_cents)
        values (${row.id}::uuid, ${toDate(input.startMonth)}::date, ${input.amountCents})`);
      return sourceOf(row);
    },

    async setAmount(sourceId, fromMonth, amountCents) {
      await lockMine();
      const rows = await tx.execute<{ source_id: string }>(sql`
        insert into app.income_source_amount (source_id, from_month, amount_cents)
        select s.id, ${toDate(fromMonth)}::date, ${amountCents}
        from app.income_source s where s.id = ${sourceId}::uuid
        on conflict (source_id, from_month) do update set amount_cents = excluded.amount_cents
        returning source_id`);
      return rows.length > 0;
    },

    async setEnd(sourceId, endMonth) {
      await lockMine();
      const rows = await tx.execute<{ id: string }>(sql`
        update app.income_source set end_month = ${toDate(endMonth)}::date
        where id = ${sourceId}::uuid
        returning id`);
      return rows.length > 0;
    },

    async delete(sourceId) {
      await lockMine();
      const rows = await tx.execute<{ id: string }>(sql`
        delete from app.income_source where id = ${sourceId}::uuid returning id`);
      return rows.length > 0;
    },

    async deleteAllMine() {
      await lockMine();
      await tx.execute(sql`select app.delete_my_income_on_account_deletion()`);
    },

    async monthTotals(from, to) {
      if (to < from) return [];
      const rows = await tx.execute<{ month: string; total_cents: string }>(
        buildMonthTotalsQuery(from, to),
      );
      return rows.map((r) => ({ month: toMonth(r.month), totalCents: Number(r.total_cents) }));
    },
  };
}
