import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPersonalIncomePort } from "@/personal-income/application/personal-income-port";
import { createIncomeSourceRepository } from "@/personal-income/infrastructure/income-source-repository";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql, asPerson, type Sql } from "../support/db";
import {
  arrangeBulkSources,
  arrangeSplitCasa,
  backdateOrganizer,
  type SplitCasa,
  type SplitMember,
  vacuumAnalyze,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// Intent 261206, U1: the server targets of performance-requirements (NFR1.1–NFR1.4) and the
// statement count of the freeze (NFR1.7), against the local Supabase. Each target: 10 warm-up
// runs, then 100 measures, and the p95 as the 95th smallest of the 100 (performance-design). The
// scenario is generated here (unit-test-instructions): 10 members, 20 sources each with 24
// changes of the amount, 10.000 transactions and an organizer created 36 months ago.
const admin = adminSql();
const appServer = appServerSql();

const WARMUPS = 10;
const MEASURES = 100;
const SLOW = 600_000;

let month: string;
let big: SplitCasa;

/** The 95th smallest of the samples, in milliseconds. */
function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1]!;
}

/** 10 warm-up runs, then the duration of each of 100 runs. */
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

/** The member's bulk sources (arrangeBulkSources), written by the migration owner. */
function arrangeSources(
  casa: SplitCasa,
  member: SplitMember,
  input: { firstMonth: string; count: number; changes: number; ended?: number },
): Promise<void> {
  return arrangeBulkSources(admin, casa, member, input);
}

/** `count` split expenses spread over the last `days` days, most of them split. */
async function arrangeTransactions(casa: SplitCasa, count: number, days: number): Promise<void> {
  await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                           occurred_on, author_membership_id, idempotency_key,
                                           split_mode)
              select ${casa.organizerId}, 'expense', 1 + (g * 7907 % 50000), ${casa.categoryId},
                     (now() at time zone 'America/Sao_Paulo')::date - (g % ${days}),
                     ${casa.members[0]!.membershipId}, gen_random_uuid(),
                     case when g % 5 = 0 then 'individual' else 'split' end
              from generate_series(1, ${count}) as g`;
}

function analyze(): Promise<void> {
  return vacuumAnalyze(admin, [
    "app.income_source",
    "app.income_source_amount",
    "app.income_sharing_settings",
    "app.transaction",
    "app.membership",
  ]);
}

class Rollback extends Error {
  constructor(readonly value: number) {
    super("rollback");
  }
}

/** Runs `work` as the person in a transaction that is always rolled back; answers its value. */
async function rolledBack(sql: Sql, personId: string, work: (tx: never) => Promise<number>) {
  try {
    await asPerson(sql, personId, async (tx) => {
      throw new Rollback(await work(tx as never));
    });
  } catch (error) {
    if (error instanceof Rollback) return error.value;
    throw error;
  }
  throw new Error("the transaction was not rolled back");
}

beforeAll(async () => {
  month = await currentMonth(admin);
  const first = shiftMonth(month, -35);
  big = await arrangeSplitCasa(
    appServer,
    admin,
    Array.from({ length: 10 }, (_, i) => `Pessoa ${i}`),
  );
  await backdateOrganizer(admin, big.organizerId, first);
  for (const [index, member] of big.members.entries()) {
    // Pessoa 1 also has 20 ended sources (NFR1.2); Pessoa 2 keeps room for one more (NFR1.3).
    await arrangeSources(big, member, {
      firstMonth: first,
      count: index === 2 ? 19 : 20,
      changes: 24,
      ended: index === 1 ? 20 : 0,
    });
  }
  await arrangeTransactions(big, 10_000, 1_060);
  await analyze();
}, SLOW);

afterAll(async () => {
  await closeDatabase();
});

describe("server targets (NFR1.1–NFR1.4)", () => {
  it(
    "app.month_split with 10 members, 20 sources each, 24 changes and 10.000 transactions: p95 up to 400 ms (NFR1.1)",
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
    "the list of sources and the income of the month with 20 open, 20 ended and 24 changes: p95 up to 300 ms (NFR1.2)",
    async () => {
      const reader = big.members[1]!;
      const samples = await measure(() =>
        withPersonTransaction(reader.person, async (tx) => {
          const port = createPersonalIncomePort({ sources: createIncomeSourceRepository(tx) });
          const sources = await port.listMySources();
          const income = await port.getMonthIncome(month);
          expect(sources.ok && sources.value).toHaveLength(40);
          expect(income.ok).toBe(true);
        }),
      );
      expect(p95(samples)).toBeLessThan(300);
    },
    SLOW,
  );

  it(
    "creating, changing, ending and deleting a source, with the person's lock: each p95 up to 300 ms (NFR1.3)",
    async () => {
      const writer = big.members[2]!;
      const port = <T>(work: (p: ReturnType<typeof createPersonalIncomePort>) => Promise<T>) =>
        withPersonTransaction(writer.person, (tx) =>
          work(createPersonalIncomePort({ sources: createIncomeSourceRepository(tx) })),
        );
      const samples = { create: [] as number[], change: [] as number[], end: [] as number[] };
      const deletes: number[] = [];
      const time = async <R extends { ok: boolean }>(
        into: number[] | null,
        work: () => Promise<R>,
      ): Promise<R> => {
        const started = performance.now();
        const result = await work();
        if (into) into.push(performance.now() - started);
        expect(result.ok).toBe(true);
        return result;
      };
      for (let run = 0; run < WARMUPS + MEASURES; run += 1) {
        const keep = run >= WARMUPS;
        const created = await time(keep ? samples.create : null, () =>
          port((p) => p.createSource({ name: "Medida", defaultCents: 300_000, startMonth: month })),
        );
        if (!created.ok) throw new Error("the source was not created");
        const sourceId = created.value.sourceId;
        await time(keep ? samples.change : null, () =>
          port((p) => p.changeSourceDefault(sourceId, 350_000)),
        );
        await time(keep ? samples.end : null, () =>
          port((p) => p.endSource(sourceId, shiftMonth(month, 1))),
        );
        await time(keep ? deletes : null, () => port((p) => p.deleteSource(sourceId)));
      }
      for (const series of [samples.create, samples.change, samples.end, deletes]) {
        expect(series).toHaveLength(MEASURES);
        expect(p95(series)).toBeLessThan(300);
      }
    },
    SLOW,
  );

  it(
    "the freeze with 10 members, 36 months and 10.000 transactions adds up to 1 s to the exit (NFR1.4)",
    async () => {
      const leaver = big.members[9]!;
      const samples = await measure(() =>
        rolledBack(appServer, leaver.person.id, async (tx: never) => {
          const sql = tx as unknown as Sql;
          await sql`select app.end_membership(${leaver.membershipId}::uuid, 'left')`;
          const started = performance.now();
          const [row] = await sql<{ frozen: number }[]>`
            select app.freeze_split_on_exit(${leaver.membershipId}::uuid, 'left') as frozen`;
          const elapsed = performance.now() - started;
          // Every month since the creation has split expenses and everyone ready.
          expect(row!.frozen).toBeGreaterThanOrEqual(35);
          return elapsed;
        }),
      );
      expect(p95(samples)).toBeLessThan(1_000);
    },
    SLOW,
  );
});

describe("statements of the freeze (NFR1.7)", () => {
  /** A Casa of `members` members created `months` months ago, everyone ready every month. */
  async function scenario(months: number, members: number): Promise<SplitCasa> {
    const casa = await arrangeSplitCasa(
      appServer,
      admin,
      Array.from({ length: members }, (_, i) => `Membro ${i}`),
    );
    const first = shiftMonth(month, -(months - 1));
    await backdateOrganizer(admin, casa.organizerId, first);
    for (const member of casa.members) {
      await arrangeSources(casa, member, { firstMonth: first, count: 1, changes: 1 });
    }
    // One split expense on the first day of each month since the creation.
    await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                             occurred_on, author_membership_id, idempotency_key,
                                             split_mode)
                select ${casa.organizerId}, 'expense', 10000, ${casa.categoryId},
                       (${`${first}-01`}::date + make_interval(months => m))::date,
                       ${casa.members[0]!.membershipId}, gen_random_uuid(), 'split'
                from generate_series(0, ${months - 1}) as m`;
    return casa;
  }

  /**
   * The statements the freeze runs inside itself, counted by pg_stat_statements with
   * `track = all` on one reserved connection of the migration owner, in a transaction rolled
   * back at the end. Only nested statements count: the call itself, the identity and the reset
   * are top-level.
   */
  async function freezeStatements(
    casa: SplitCasa,
  ): Promise<{ statements: number; foreignKeyChecks: number; frozen: number; detail: string }> {
    const leaver = casa.members.at(-1)!;
    const claims = JSON.stringify({ sub: leaver.person.id, role: "authenticated" });
    const conn = await admin.reserve();
    try {
      await conn`create extension if not exists pg_stat_statements with schema extensions`;
      await conn.unsafe("set pg_stat_statements.track = 'all'");
      await conn.unsafe("begin");
      await conn`select set_config('request.jwt.claims', ${claims}, true)`;
      await conn`select set_config('role', 'authenticated', true)`;
      await conn`select app.end_membership(${leaver.membershipId}::uuid, 'left')`;
      await conn`select set_config('role', 'postgres', true)`;
      await conn`select extensions.pg_stat_statements_reset()`;
      await conn`select set_config('role', 'authenticated', true)`;
      const [row] = await conn<{ frozen: number }[]>`
        select app.freeze_split_on_exit(${leaver.membershipId}::uuid, 'left') as frozen`;
      await conn`select set_config('role', 'postgres', true)`;
      const nested = await conn<{ calls: number; query: string; foreignKey: boolean }[]>`
        select calls::int as calls,
               left(regexp_replace(query, '[[:space:]]+', ' ', 'g'), 90) as query,
               (query like 'SELECT % FROM ONLY %' and query like '%FOR KEY SHARE OF x%')
                 as "foreignKey"
        from extensions.pg_stat_statements
        where not toplevel and dbid = (select oid from pg_database where datname = current_database())
        order by calls desc, query`;
      // Postgres checks each foreign key of each inserted row with its own internal query
      // ("SELECT 1 FROM ONLY ... FOR KEY SHARE OF x"): those follow the rows written, not the
      // statements of the function, and are counted apart.
      const own = nested.filter((s) => !s.foreignKey);
      return {
        statements: own.reduce((sum, s) => sum + s.calls, 0),
        foreignKeyChecks: nested.filter((s) => s.foreignKey).reduce((sum, s) => sum + s.calls, 0),
        frozen: row!.frozen,
        // Which statements ran, to read a failure.
        detail: nested.map((s) => `${s.calls}× ${s.query}`).join("\n"),
      };
    } finally {
      await conn.unsafe("rollback").catch(() => undefined);
      await conn.unsafe("reset pg_stat_statements.track").catch(() => undefined);
      conn.release();
    }
  }

  it(
    "runs the same number of statements with 3 and 36 months and with 2 and 10 members, at most 10",
    async () => {
      const short = await freezeStatements(await scenario(3, 2));
      const long = await freezeStatements(await scenario(36, 2));
      const many = await freezeStatements(await scenario(3, 10));
      expect(short.frozen).toBe(3);
      expect(long.frozen).toBe(36);
      expect(many.frozen).toBe(3);
      expect(short.statements).toBeGreaterThan(0);
      // The foreign-key checks follow the rows: one month and one share row bring their own.
      expect(short.foreignKeyChecks, short.detail).toBeGreaterThan(0);
      expect(long.foreignKeyChecks).toBeGreaterThan(short.foreignKeyChecks);
      expect(long.statements, `36 months:\n${long.detail}`).toBe(short.statements);
      expect(many.statements, `10 members:\n${many.detail}`).toBe(short.statements);
      // NFR1.7 (scalability-requirements): at most 10 statements.
      expect(short.statements, short.detail).toBeLessThanOrEqual(10);
    },
    SLOW,
  );
});
