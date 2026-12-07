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
//
// U2 adds the month adjustments (`app.income_source_adjustment`, one per source and month) and the
// one-off incomes (`app.income_one_off`). The adjustment writes never take the lock themselves:
// the save of R4 takes it once for all its lines (BR1.7, BR1.8, NFR1.18). A one-off income takes
// no lock: its repetition is absorbed by the unique (person, key) (BR2.4, NFR3.10), and the
// foreign key to the profile covers an account deletion under way.
import { type SQL, sql } from "drizzle-orm";
import type {
  IncomeSource,
  IncomeSourceAdjustment,
  IncomeSourceAmount,
} from "@/personal-income/domain/income-source";
import type { NewOneOffIncome, OneOffIncome } from "@/personal-income/domain/one-off";
import type { PersonTx } from "@/platform/db/person-transaction";
import { monthBounds, type MonthRef } from "@/shared-kernel/month-ref";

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
  /** BR1.7: the last month it counts; BR1.10 (U2): the adjustments after it are deleted. */
  setEnd(sourceId: string, endMonth: MonthRef): Promise<boolean>;
  /** BR1.8: the source and, by cascade, all its amounts. */
  delete(sourceId: string): Promise<boolean>;
  /**
   * BR5.4, contract 15: every source and amount of the person, through
   * app.delete_my_income_on_account_deletion, only inside an account deletion (the transaction
   * marked with `app.account_deleting`); outside it the database refuses with 42501.
   */
  deleteAllMine(): Promise<void>;
  /**
   * BR1.9 with BR1.5 of U2: the income of each month in [from, to] with a source in force (the
   * adjustment of the month, else the default in force), in one query. One-offs are not in it.
   */
  monthTotals(from: MonthRef, to: MonthRef): Promise<{ month: MonthRef; totalCents: number }[]>;

  // --- U2 ---------------------------------------------------------------------------------

  /**
   * For the save of R4 (BR1.2, BR1.9), in one query: each of `sourceIds` that is hers, with the
   * default amount in force in `month` (null when no amount row is in force). A source of another
   * person is not in the answer.
   */
  sourcesWithDefault(
    month: MonthRef,
    sourceIds: readonly string[],
  ): Promise<{ source: IncomeSource; defaultCents: number | null }[]>;
  /** The adjustments of the person's sources in `month` (by the primary key, NFR1.15). */
  adjustmentsOf(month: MonthRef): Promise<IncomeSourceAdjustment[]>;
  /** BR1.3: one statement; the same source and month replaces the amount. The caller locks. */
  upsertAdjustments(
    month: MonthRef,
    lines: readonly { sourceId: string; amountCents: number }[],
  ): Promise<void>;
  /** BR1.4: one statement; a source without an adjustment in the month changes nothing. */
  deleteAdjustments(month: MonthRef, sourceIds: readonly string[]): Promise<void>;
  /** The one-off incomes of the person dated in `month` (an index range, NFR1.12, NFR1.15). */
  oneOffsOf(month: MonthRef): Promise<OneOffIncome[]>;
  /** BR2.4, NFR3.10: the same key answers the row already written, without writing another. */
  insertOneOff(input: NewOneOffIncome): Promise<OneOffIncome>;
  /** BR2.5: deletes the person's one-off income; false when it is not hers or is gone. */
  deleteOneOff(oneOffId: string): Promise<boolean>;
  /** BR2.6: per month in [from, to] with any one-off income, their sum, in one query. */
  oneOffTotals(from: MonthRef, to: MonthRef): Promise<{ month: MonthRef; totalCents: number }[]>;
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

/**
 * BR1.5, BR1.9: per month in [from, to], the sum of the value of each source in force: the
 * adjustment of the month (U2, by its primary key) when there is one, else the default in force.
 * The same rule as app.person_month_incomes (NFR8.6).
 */
export function buildMonthTotalsQuery(from: MonthRef, to: MonthRef): SQL {
  return sql`
    select m.month_start::date::text as month,
           sum(coalesce(
             (select adj.amount_cents from app.income_source_adjustment adj
              where adj.source_id = s.id and adj.month = m.month_start::date),
             a.amount_cents,
             0
           ))::text as total_cents
    from app.income_source s
    cross join lateral generate_series(
      greatest(s.start_month, ${toDate(from)}::date)::timestamp,
      least(coalesce(s.end_month, ${toDate(to)}::date), ${toDate(to)}::date)::timestamp,
      interval '1 month'
    ) as m(month_start)
    left join lateral (
      select x.amount_cents from app.income_source_amount x
      where x.source_id = s.id and x.from_month <= m.month_start::date
      order by x.from_month desc limit 1
    ) as a on true
    group by m.month_start
    order by m.month_start`;
}

/**
 * U2: the adjustments of the person's sources in a month. The join from her sources reads each
 * adjustment by the (source_id, month) primary key (NFR1.15), never a scan of everyone's.
 */
export function buildAdjustmentsQuery(month: MonthRef): SQL {
  return sql`
    select j.source_id, j.amount_cents::text as amount_cents
    from app.income_source s
    join app.income_source_adjustment j
      on j.source_id = s.id and j.month = ${toDate(month)}::date
    where s.person_id = (select auth.uid())
    order by j.source_id`;
}

/** U2: the person's one-off incomes dated in a month, by a range of the (person, date) index. */
export function buildOneOffsQuery(month: MonthRef): SQL {
  const { fromDate, toDate: nextMonth } = monthBounds(month);
  return sql`
    select id, received_on::text as received_on, amount_cents::text as amount_cents, description
    from app.income_one_off
    where person_id = (select auth.uid())
      and received_on >= ${fromDate}::date and received_on < ${nextMonth}::date
    order by received_on, created_at, id`;
}

/** U2 (BR2.6): per month in [from, to], the sum of the person's one-off incomes. */
export function buildOneOffTotalsQuery(from: MonthRef, to: MonthRef): SQL {
  return sql`
    select date_trunc('month', received_on)::date::text as month,
           sum(amount_cents)::text as total_cents
    from app.income_one_off
    where person_id = (select auth.uid())
      and received_on >= ${toDate(from)}::date and received_on < ${monthBounds(to).toDate}::date
    group by 1
    order by 1`;
}

/** `array[$1::uuid, $2::uuid, ...]`, each id a bound parameter. */
function uuidArray(ids: readonly string[]): SQL {
  return sql`array[${sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  )}]::uuid[]`;
}

/** Money comes back from SQL as text (bigint); never past a safe integer (NFR3.1). */
function cents(text: string): number {
  const value = Number(text);
  if (!Number.isSafeInteger(value)) throw new Error("income amount outside the safe integer range");
  return value;
}

interface OneOffRow extends Record<string, unknown> {
  id: string;
  received_on: string;
  amount_cents: string;
  description: string;
}

function oneOffOf(row: OneOffRow): OneOffIncome {
  return {
    oneOffId: row.id,
    receivedOn: row.received_on,
    amountCents: cents(row.amount_cents),
    description: row.description,
  };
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
      if (rows.length === 0) return false;
      // BR1.10 (U2): no adjustment is left in a month where the source no longer counts.
      await tx.execute(sql`
        delete from app.income_source_adjustment
        where source_id = ${sourceId}::uuid and month > ${toDate(endMonth)}::date`);
      return true;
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
      return rows.map((r) => ({ month: toMonth(r.month), totalCents: cents(r.total_cents) }));
    },

    async sourcesWithDefault(month, sourceIds) {
      if (sourceIds.length === 0) return [];
      const rows = await tx.execute<SourceRow & { default_cents: string | null }>(sql`
        select s.id, s.name, s.start_month::text as start_month, s.end_month::text as end_month,
               (select x.amount_cents::text from app.income_source_amount x
                where x.source_id = s.id and x.from_month <= ${toDate(month)}::date
                order by x.from_month desc limit 1) as default_cents
        from app.income_source s
        where s.id = any(${uuidArray(sourceIds)})`);
      return rows.map((row) => ({
        source: sourceOf(row),
        defaultCents: row.default_cents === null ? null : cents(row.default_cents),
      }));
    },

    async adjustmentsOf(month) {
      const rows = await tx.execute<{ source_id: string; amount_cents: string }>(
        buildAdjustmentsQuery(month),
      );
      return rows.map((r) => ({
        sourceId: r.source_id,
        month,
        amountCents: cents(r.amount_cents),
      }));
    },

    async upsertAdjustments(month, lines) {
      if (lines.length === 0) return;
      const amounts = sql.join(
        lines.map((l) => sql`${l.amountCents}::bigint`),
        sql`, `,
      );
      await tx.execute(sql`
        insert into app.income_source_adjustment (source_id, month, amount_cents)
        select l.source_id, ${toDate(month)}::date, l.amount_cents
        from unnest(${uuidArray(lines.map((l) => l.sourceId))}, array[${amounts}]::bigint[])
          as l(source_id, amount_cents)
        on conflict (source_id, month)
        do update set amount_cents = excluded.amount_cents, updated_at = now()`);
    },

    async deleteAdjustments(month, sourceIds) {
      if (sourceIds.length === 0) return;
      await tx.execute(sql`
        delete from app.income_source_adjustment
        where source_id = any(${uuidArray(sourceIds)}) and month = ${toDate(month)}::date`);
    },

    async oneOffsOf(month) {
      const rows = await tx.execute<OneOffRow>(buildOneOffsQuery(month));
      return rows.map(oneOffOf);
    },

    async insertOneOff(input) {
      // Raw SQL: only the columns the person may write (column privileges).
      const inserted = await tx.execute<OneOffRow>(sql`
        insert into app.income_one_off (person_id, received_on, amount_cents, description,
                                        idempotency_key)
        values ((select auth.uid()), ${input.receivedOn}::date, ${input.amountCents},
                ${input.description}, ${input.idempotencyKey})
        on conflict (person_id, idempotency_key) do nothing
        returning id, received_on::text as received_on, amount_cents::text as amount_cents,
                  description`);
      const row = inserted[0];
      if (row) return oneOffOf(row);
      // BR2.4: the same submission again answers the row it wrote.
      const existing = await tx.execute<OneOffRow>(sql`
        select id, received_on::text as received_on, amount_cents::text as amount_cents,
               description
        from app.income_one_off
        where person_id = (select auth.uid()) and idempotency_key = ${input.idempotencyKey}`);
      const found = existing[0];
      if (!found) throw new Error("income_one_off insert returned no row");
      return oneOffOf(found);
    },

    async deleteOneOff(oneOffId) {
      const rows = await tx.execute<{ id: string }>(sql`
        delete from app.income_one_off where id = ${oneOffId}::uuid returning id`);
      return rows.length > 0;
    },

    async oneOffTotals(from, to) {
      if (to < from) return [];
      const rows = await tx.execute<{ month: string; total_cents: string }>(
        buildOneOffTotalsQuery(from, to),
      );
      return rows.map((r) => ({ month: toMonth(r.month), totalCents: cents(r.total_cents) }));
    },
  };
}
