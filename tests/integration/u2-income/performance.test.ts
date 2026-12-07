import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createSplitRepository } from "@/income-split/infrastructure/split-repository";
import { createPersonalIncomePort } from "@/personal-income/application/personal-income-port";
import { createIncomeSourceRepository } from "@/personal-income/infrastructure/income-source-repository";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql, asPerson, type Sql } from "../support/db";
import {
  arrangeBulkSources,
  arrangeSplitCasa,
  backdateOrganizer,
  giveConsent,
  type SplitCasa,
  type SplitMember,
  vacuumAnalyze,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeShared } from "../support/organizers";

// Intent 261206, U2: the server targets of performance-requirements (NFR1.10–NFR1.14) and the
// statement counts of scalability-requirements (NFR1.16–NFR1.18), against the local Supabase.
// Each target: 10 warm-up runs, then 100 measures, and the p95 as the 95th smallest of the 100.
// The reference volume of U2 for the measured person: 20 open and 20 ended sources with 24
// changes and an adjustment in each of the last 120 months, 6.000 one-off incomes (50 a month for
// 120 months) and 10 shared organizers. NFR1.13 and NFR1.14 reuse the scenario of U1 (10 members,
// 20 sources each with 24 changes, 10.000 transactions, 36 months) with an adjustment in each of
// the last 36 months of each source.
const admin = adminSql();
const appServer = appServerSql();

const WARMUPS = 10;
const MEASURES = 100;
const SLOW = 900_000;

let month: string;
let reference: SplitCasa;
let mia: SplitMember;
let big: SplitCasa;

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1]!;
}

async function measure(work: (run: number) => Promise<number | void>): Promise<number[]> {
  for (let run = 0; run < WARMUPS; run += 1) await work(run);
  const samples: number[] = [];
  for (let run = WARMUPS; run < WARMUPS + MEASURES; run += 1) {
    const started = performance.now();
    const own = await work(run);
    samples.push(typeof own === "number" ? own : performance.now() - started);
  }
  return samples;
}

class Rollback extends Error {
  constructor(readonly value: number) {
    super("rollback");
  }
}

async function rolledBack(sql: Sql, personId: string, work: (tx: Sql) => Promise<number>) {
  try {
    await asPerson(sql, personId, async (tx) => {
      throw new Rollback(await work(tx as unknown as Sql));
    });
  } catch (error) {
    if (error instanceof Rollback) return error.value;
    throw error;
  }
  throw new Error("the transaction was not rolled back");
}

/** An adjustment in each of the last `months` months of every source of the people. */
function arrangeAdjustments(people: string[], months: number): Promise<unknown> {
  return admin`
    insert into app.income_source_adjustment (source_id, month, amount_cents)
    select s.id, (${`${shiftMonth(month, -(months - 1))}-01`}::date
                  + make_interval(months => k))::date,
           50000 + k * 100
    from app.income_source s, generate_series(0, ${months - 1}) as k
    where s.person_id = any(${people}::uuid[])
    on conflict (source_id, month) do nothing`;
}

const port = <T>(
  person: SplitMember["person"],
  work: (p: ReturnType<typeof createPersonalIncomePort>) => Promise<T>,
) =>
  withPersonTransaction(person, (tx) =>
    work(createPersonalIncomePort({ sources: createIncomeSourceRepository(tx) })),
  );

beforeAll(async () => {
  month = await currentMonth(admin);
  // The reference volume of U2 (Mia).
  reference = await arrangeSplitCasa(appServer, admin, ["Mia", "Lu"]);
  mia = reference.members[0]!;
  const first = shiftMonth(month, -119);
  await arrangeBulkSources(admin, reference, mia, {
    firstMonth: first,
    count: 20,
    changes: 24,
    ended: 20,
  });
  await arrangeAdjustments([mia.person.id], 120);
  await admin`
    insert into app.income_one_off (person_id, received_on, amount_cents, description,
                                    idempotency_key)
    select ${mia.person.id}::uuid,
           (${`${first}-01`}::date + make_interval(months => k))::date + (j % 28),
           100 + j, 'Avulsa ' || j, 'perf-' || k || '-' || j
    from generate_series(0, 119) as k, generate_series(1, 50) as j`;
  for (let i = 1; i < 10; i += 1) {
    const other = await arrangeShared(appServer, mia.person, `Grupo ${i}`);
    await giveConsent(appServer, other, {
      person: mia.person,
      membershipId: other.ownerMembershipId,
    });
  }

  // The scenario of U1 with adjustments in the last 36 months (NFR1.13, NFR1.14).
  const since = shiftMonth(month, -35);
  big = await arrangeSplitCasa(
    appServer,
    admin,
    Array.from({ length: 10 }, (_, i) => `Pessoa ${i}`),
  );
  await backdateOrganizer(admin, big.organizerId, since);
  for (const member of big.members) {
    await arrangeBulkSources(admin, big, member, { firstMonth: since, count: 20, changes: 24 });
  }
  await arrangeAdjustments(
    big.members.map((m) => m.person.id),
    36,
  );
  await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                           occurred_on, author_membership_id, idempotency_key,
                                           split_mode)
              select ${big.organizerId}, 'expense', 1 + (g * 7907 % 50000), ${big.categoryId},
                     (now() at time zone 'America/Sao_Paulo')::date - (g % 1060),
                     ${big.members[0]!.membershipId}, gen_random_uuid(),
                     case when g % 5 = 0 then 'individual' else 'split' end
              from generate_series(1, 10000) as g`;
  await vacuumAnalyze(admin, [
    "app.income_source",
    "app.income_source_amount",
    "app.income_source_adjustment",
    "app.income_one_off",
    "app.income_sharing_settings",
    "app.transaction",
    "app.membership",
    "app.split_snapshot",
  ]);
}, SLOW);

afterAll(async () => {
  await closeDatabase();
});

describe("server targets (NFR1.10–NFR1.14)", () => {
  it(
    "opening R4: getMonthIncome and the splits of the month, p95 up to 300 ms (NFR1.10)",
    async () => {
      const samples = await measure(() =>
        withPersonTransaction(mia.person, async (tx) => {
          const income = await createPersonalIncomePort({
            sources: createIncomeSourceRepository(tx),
          }).getMonthIncome(month);
          const targets = await createSplitRepository(tx).monthTargets(month);
          expect(income.ok && income.value.sources).toHaveLength(20);
          expect(income.ok && income.value.oneOffs.length).toBeGreaterThan(0);
          expect(targets).toHaveLength(10);
        }),
      );
      expect(p95(samples)).toBeLessThan(300);
    },
    SLOW,
  );

  it(
    "saving R4 with 20 lines, adding and removing a one-off income: each p95 up to 300 ms (NFR1.11)",
    async () => {
      const listed = await port(mia.person, (p) => p.getMonthIncome(month));
      const sources = listed.ok ? listed.value.sources.map((s) => s.sourceId) : [];
      expect(sources).toHaveLength(20);
      const saves = await measure((run) =>
        port(mia.person, async (p) => {
          const result = await p.saveMonthIncome(
            month,
            sources.map((sourceId, i) => ({
              sourceId,
              amountCents: i % 4 === 0 ? null : 10_000 + run,
            })),
          );
          expect(result.ok).toBe(true);
        }),
      );
      const ids: string[] = [];
      const adds = await measure(() =>
        port(mia.person, async (p) => {
          const added = await p.addOneOff({
            receivedOn: `${month}-01`,
            amountCents: 1_234,
            description: "Medida",
            idempotencyKey: randomUUID(),
          });
          if (!added.ok) throw new Error("the one-off income was not added");
          ids.push(added.value.oneOffId);
        }),
      );
      const removes = await measure((run) =>
        port(mia.person, async (p) => {
          expect((await p.removeOneOff(ids[run]!)).ok).toBe(true);
        }),
      );
      for (const series of [saves, adds, removes]) {
        expect(series).toHaveLength(MEASURES);
        expect(p95(series)).toBeLessThan(300);
      }
    },
    SLOW,
  );

  it(
    "the totals of 12 months with the one-off incomes: p95 up to 300 ms (NFR1.12)",
    async () => {
      const samples = await measure(() =>
        port(mia.person, async (p) => {
          const totals = await p.getMonthlyIncomeTotals(shiftMonth(month, -11), month);
          expect(totals.ok && totals.value).toHaveLength(12);
        }),
      );
      expect(p95(samples)).toBeLessThan(300);
    },
    SLOW,
  );

  it(
    "app.month_split with the adjustments of the last 36 months: p95 up to 400 ms (NFR1.13)",
    async () => {
      const reader = big.members[3]!;
      const samples = await measure(async () => {
        const [row] = await asPerson(
          appServer,
          reader.person.id,
          (tx) => tx<{ status: string; members: number }[]>`
            select s->>'status' as status, jsonb_array_length(s->'members') as members
            from app.month_split(${big.organizerId}::uuid, ${month}) as s`,
        );
        expect(row).toEqual({ status: "complete", members: 10 });
      });
      expect(p95(samples)).toBeLessThan(400);
    },
    SLOW,
  );

  it(
    "the freeze with the adjustments adds up to 1 s to the exit (NFR1.14)",
    async () => {
      const leaver = big.members[9]!;
      const samples = await measure(() =>
        rolledBack(appServer, leaver.person.id, async (sql) => {
          await sql`select app.end_membership(${leaver.membershipId}::uuid, 'left')`;
          const started = performance.now();
          const [row] = await sql<{ frozen: number }[]>`
            select app.freeze_split_on_exit(${leaver.membershipId}::uuid, 'left') as frozen`;
          const elapsed = performance.now() - started;
          expect(row!.frozen).toBeGreaterThanOrEqual(35);
          return elapsed;
        }),
      );
      expect(p95(samples)).toBeLessThan(1_000);
    },
    SLOW,
  );
});

/**
 * The statements a call runs inside itself, counted by pg_stat_statements with `track = all` on
 * one reserved connection of the migration owner, in a transaction rolled back at the end, as the
 * person. Only nested statements count; the foreign-key checks Postgres runs per inserted row are
 * counted apart.
 */
async function nestedStatements(
  personId: string,
  before: (conn: Sql) => Promise<unknown>,
  call: (conn: Sql) => Promise<number>,
): Promise<{ statements: number; value: number; detail: string }> {
  const claims = JSON.stringify({ sub: personId, role: "authenticated" });
  const conn = await admin.reserve();
  try {
    await conn`create extension if not exists pg_stat_statements with schema extensions`;
    await conn.unsafe("set pg_stat_statements.track = 'all'");
    await conn.unsafe("begin");
    await conn`select set_config('request.jwt.claims', ${claims}, true)`;
    await conn`select set_config('role', 'authenticated', true)`;
    await before(conn as unknown as Sql);
    await conn`select set_config('role', 'postgres', true)`;
    await conn`select extensions.pg_stat_statements_reset()`;
    await conn`select set_config('role', 'authenticated', true)`;
    const value = await call(conn as unknown as Sql);
    await conn`select set_config('role', 'postgres', true)`;
    const nested = await conn<{ calls: number; query: string; foreignKey: boolean }[]>`
      select calls::int as calls,
             left(regexp_replace(query, '[[:space:]]+', ' ', 'g'), 90) as query,
             (query like 'SELECT % FROM ONLY %' and query like '%FOR KEY SHARE OF x%')
               as "foreignKey"
      from extensions.pg_stat_statements
      where not toplevel and dbid = (select oid from pg_database where datname = current_database())
      order by calls desc, query`;
    const own = nested.filter((s) => !s.foreignKey);
    return {
      statements: own.reduce((sum, s) => sum + s.calls, 0),
      value,
      detail: nested.map((s) => `${s.calls}× ${s.query}`).join("\n"),
    };
  } finally {
    await conn.unsafe("rollback").catch(() => undefined);
    await conn.unsafe("reset pg_stat_statements.track").catch(() => undefined);
    conn.release();
  }
}

describe("statements (NFR1.16–NFR1.18)", () => {
  /** A Casa of `members` members created `months` months ago, adjusted in every month. */
  async function scenario(months: number, members: number): Promise<SplitCasa> {
    const casa = await arrangeSplitCasa(
      appServer,
      admin,
      Array.from({ length: members }, (_, i) => `Membro ${i}`),
    );
    const first = shiftMonth(month, -(months - 1));
    await backdateOrganizer(admin, casa.organizerId, first);
    for (const member of casa.members) {
      await arrangeBulkSources(admin, casa, member, { firstMonth: first, count: 1, changes: 1 });
    }
    await arrangeAdjustments(
      casa.members.map((m) => m.person.id),
      months,
    );
    await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                             occurred_on, author_membership_id, idempotency_key,
                                             split_mode)
                select ${casa.organizerId}, 'expense', 10000, ${casa.categoryId},
                       (${`${first}-01`}::date + make_interval(months => m))::date,
                       ${casa.members[0]!.membershipId}, gen_random_uuid(), 'split'
                from generate_series(0, ${months - 1}) as m`;
    return casa;
  }

  function freezeStatements(casa: SplitCasa) {
    const leaver = casa.members.at(-1)!;
    return nestedStatements(
      leaver.person.id,
      (conn) => conn`select app.end_membership(${leaver.membershipId}::uuid, 'left')`,
      async (conn) => {
        const [row] = await conn<{ frozen: number }[]>`
          select app.freeze_split_on_exit(${leaver.membershipId}::uuid, 'left') as frozen`;
        return row!.frozen;
      },
    );
  }

  it(
    "the freeze with adjustments in every month: the same statements with 3 and 36 months and 2 and 10 members, at most 10 (NFR1.16)",
    async () => {
      const short = await freezeStatements(await scenario(3, 2));
      const long = await freezeStatements(await scenario(36, 2));
      const many = await freezeStatements(await scenario(3, 10));
      expect([short.value, long.value, many.value]).toEqual([3, 36, 3]);
      expect(long.statements, `36 months:\n${long.detail}`).toBe(short.statements);
      expect(many.statements, `10 members:\n${many.detail}`).toBe(short.statements);
      expect(short.statements, short.detail).toBeLessThanOrEqual(10);
    },
    SLOW,
  );

  it(
    "app.my_month_split_targets: the same statements with 1 and 10 organizers and 0 and 36 frozen months (NFR1.17)",
    async () => {
      const targets = (personId: string) =>
        nestedStatements(
          personId,
          async () => undefined,
          async (conn) => {
            const rows =
              await conn`select * from app.my_month_split_targets(${`${month}-01`}::date)`;
            return rows.length;
          },
        );
      // One organizer, nothing frozen.
      const one = await arrangeSplitCasa(appServer, admin, ["Uma", "Outra"]);
      await giveConsent(appServer, one, one.members[0]!);
      const few = await targets(one.members[0]!.person.id);
      // Mia: 10 organizers; 36 frozen months in each.
      const memberships = await admin<{ id: string; organizer_id: string }[]>`
        select id, organizer_id from app.membership
        where person_id = ${mia.person.id} and status = 'active'`;
      for (const m of memberships) {
        await admin`
          insert into app.split_snapshot (organizer_id, month, split_total_cents,
                                          reason_membership_id, reason)
          select ${m.organizer_id}::uuid,
                 to_char((${`${shiftMonth(month, -35)}-01`}::date + make_interval(months => k)),
                         'YYYY-MM'),
                 1000, ${m.id}::uuid, 'left'
          from generate_series(0, 35) as k
          on conflict (organizer_id, month) do nothing`;
      }
      const lots = await targets(mia.person.id);
      expect(few.value).toBe(1);
      expect(lots.value).toBe(10);
      expect(lots.statements, `10 organizers:\n${lots.detail}`).toBe(few.statements);
      // The check of the caller and the one query (plus the nested auth.uid() reads, if any).
      expect(few.statements, few.detail).toBeLessThanOrEqual(4);
    },
    SLOW,
  );

  it(
    "saving R4 takes the person's lock once, with 1 and with 20 lines (NFR1.18)",
    async () => {
      const listed = await port(mia.person, (p) => p.getMonthIncome(month));
      const sources = listed.ok ? listed.value.sources.map((s) => s.sourceId) : [];
      const locksFor = async (lines: number, amount: number) => {
        await admin`create extension if not exists pg_stat_statements with schema extensions`;
        await admin`select extensions.pg_stat_statements_reset()`;
        const saved = await port(mia.person, (p) =>
          p.saveMonthIncome(
            month,
            sources.slice(0, lines).map((sourceId) => ({ sourceId, amountCents: amount })),
          ),
        );
        expect(saved.ok).toBe(true);
        const [row] = await admin<{ locks: number; writes: number }[]>`
          select coalesce(sum(calls) filter (where query ilike '%for no key update%'), 0)::int
                   as locks,
                 coalesce(sum(calls) filter (where query ilike '%income_source_adjustment%'
                                               and (query ilike 'insert%' or query ilike 'delete%')),
                          0)::int as writes
          from extensions.pg_stat_statements
          where dbid = (select oid from pg_database where datname = current_database())`;
        return row!;
      };
      const one = await locksFor(1, 77_777);
      const twenty = await locksFor(20, 88_888);
      expect(one.locks).toBe(1);
      expect(twenty.locks).toBe(1);
      expect(twenty.writes).toBeLessThanOrEqual(2);
    },
    SLOW,
  );
});
