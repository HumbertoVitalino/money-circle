import type { SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildListAmountsQuery,
  buildListSourcesQuery,
  buildMonthTotalsQuery,
} from "@/personal-income/infrastructure/income-source-repository";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql } from "../support/db";
import { explainOf } from "../support/explain";
import {
  arrangeBulkSources,
  arrangeSplitCasa,
  monthSplitAs,
  type SplitCasa,
  type SplitMember,
  vacuumAnalyze,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// Intent 261206, U1, NFR1.6 (scalability-requirements; scalability-design): the amount in force
// of a source in a month is found by the index on (source, from_month) — the primary key of
// app.income_source_amount — and the sources of a person by income_source_person_idx. Plan test
// with the volume of performance.test.ts: 10 members, 20 sources each, 24 changes per source,
// then `vacuum analyze`; no sequential scan on the sources nor on the amounts, and no read of the
// amounts' key without an index condition, in:
//   - app.month_split: a plpgsql function, whose inner statements EXPLAIN does not show; its only
//     read of the incomes is app.person_month_incomes (security definer, so never inlined), and
//     the test explains that function's own body, read from pg_proc, with the organizer's members
//     and the month, as its owner (the role it runs as);
//   - the source list (the sources and their amounts) and the amount in force of each month
//     (monthTotals): the repository's own queries, as the person, under Row Level Security.
// Background volume (decision on NFR1.6, option A): besides the organizer, 1.000 other people
// outside it, each with 4 sources of 12 amount rows (4.000 sources and 48.000 amounts), written
// in bulk by the migration owner. NFR1.6 is about the tables of a real database, which also hold
// everyone else's sources; with only the organizer's 200 sources (3 pages) a sequential scan is
// cheaper than any index, so the criterion is measured against tables that also hold other
// people's sources. The criterion itself is unchanged (no planner setting, no extra index). The
// background is deleted at the end, so later files see the database as before.
const admin = adminSql();
const appServer = appServerSql();

const INCOME_TABLES = ["income_source", "income_source_amount"];
const BACKGROUND = { people: 1_000, sourcesEach: 4, amountsEach: 12 };
const BACKGROUND_TAG = `u1plan-${crypto.randomUUID().slice(0, 8)}`;

let month: string;
let first: string;
let big: SplitCasa;
let member: SplitMember;

/**
 * The other people of the database, outside the organizer: auth users with an activated profile,
 * each with `sourcesEach` open sources of `amountsEach` amount rows a month apart, in one bulk
 * statement as the migration owner.
 */
async function arrangeBackground(firstMonth: string): Promise<void> {
  await admin`
    with people as (
      insert into auth.users (id, aud, role, email, created_at, updated_at)
      select gen_random_uuid(), 'authenticated', 'authenticated',
             ${BACKGROUND_TAG} || '-' || g || '@teste.local', now(), now()
      from generate_series(1, ${BACKGROUND.people}) as g
      returning id, email
    ),
    profiles as (
      insert into app.user_profile (person_id, display_name, email, activated_at)
      select id, 'Pessoa de fora', email, now() from people
      returning person_id
    ),
    sources as (
      insert into app.income_source (person_id, name, start_month)
      select p.person_id, 'Fonte ' || k, ${`${firstMonth}-01`}::date
      from profiles p, generate_series(1, ${BACKGROUND.sourcesEach}) as k
      returning id, start_month
    )
    insert into app.income_source_amount (source_id, from_month, amount_cents)
    select s.id, (s.start_month + make_interval(months => k))::date, 100000 + k * 1000
    from sources s, generate_series(0, ${BACKGROUND.amountsEach - 1}) as k`;
}

afterAll(async () => {
  await admin`
    delete from app.income_source s
    using app.user_profile p
    where p.person_id = s.person_id and p.email like ${`${BACKGROUND_TAG}-%`}`;
  // Intent 261206, U4 (ADR-012): the deletes above mark the stored summary of these people.
  await admin`delete from app.balance_month_summary where person_id in (
                select person_id from app.user_profile where email like ${`${BACKGROUND_TAG}-%`})`;
  await admin`delete from app.balance_dirty_log where person_id in (
                select person_id from app.user_profile where email like ${`${BACKGROUND_TAG}-%`})`;
  await admin`delete from app.user_profile where email like ${`${BACKGROUND_TAG}-%`}`;
  await admin`delete from auth.users where email like ${`${BACKGROUND_TAG}-%`}`;
  await closeDatabase();
});

beforeAll(async () => {
  month = await currentMonth(admin);
  // 24 changes a month apart, the last one in the current month.
  first = shiftMonth(month, -23);
  big = await arrangeSplitCasa(
    appServer,
    admin,
    Array.from({ length: 10 }, (_, i) => `Pessoa ${i}`),
  );
  for (const each of big.members) {
    await arrangeBulkSources(admin, big, each, { firstMonth: first, count: 20, changes: 24 });
  }
  member = big.members[5]!;
  await arrangeBackground(first);
  await vacuumAnalyze(admin, ["app.income_source", "app.income_source_amount", "app.user_profile"]);
});

interface PlanNode {
  "Node Type": string;
  "Relation Name"?: string;
  "Index Name"?: string;
  "Index Cond"?: string;
  Plans?: PlanNode[];
}

/** Every node of an EXPLAIN (format json) result, depth first. */
function nodesOf(explain: unknown): PlanNode[] {
  const rows = explain as { "QUERY PLAN": { Plan: PlanNode }[] }[];
  const nodes: PlanNode[] = [];
  const visit = (node: PlanNode) => {
    nodes.push(node);
    for (const child of node.Plans ?? []) visit(child);
  };
  for (const row of rows) for (const plan of row["QUERY PLAN"]) visit(plan.Plan);
  return nodes;
}

/**
 * The sequential scans on the income tables; the index scans of the amounts without an index
 * condition (the whole key read and filtered, as bad as a sequential scan); the indexes used.
 */
function summary(explain: unknown) {
  const nodes = nodesOf(explain);
  return {
    seqScans: nodes
      .filter((n) => n["Node Type"] === "Seq Scan")
      .map((n) => n["Relation Name"])
      .filter((relation) => relation !== undefined && INCOME_TABLES.includes(relation)),
    unboundedAmountScans: nodes
      .filter(
        (n) =>
          n["Relation Name"] === "income_source_amount" &&
          n["Node Type"].startsWith("Index") &&
          n["Index Cond"] === undefined,
      )
      .map((n) => n["Index Name"]),
    indexes: [...new Set(nodes.map((n) => n["Index Name"]).filter((i) => i !== undefined))],
    relations: [...new Set(nodes.map((n) => n["Relation Name"]).filter((r) => r !== undefined))],
  };
}

/** EXPLAIN of a repository query as `member`, under Row Level Security. */
function explainAsMember(query: SQL): Promise<unknown> {
  return withPersonTransaction(member.person, (tx) =>
    tx.execute(explainOf(new PgDialect().sqlToQuery(query))),
  );
}

describe("the volume (NFR1.6)", () => {
  it("has 10 members with 20 sources of 24 amount rows each", async () => {
    const [row] = await admin<{ people: number; sources: number; amounts: number }[]>`
      select count(distinct s.person_id)::int as people,
             count(distinct s.id)::int as sources,
             count(*)::int as amounts
      from app.income_source s
      join app.income_source_amount a on a.source_id = s.id
      where s.person_id = any(${big.members.map((m) => m.person.id)}::uuid[])`;
    expect(row).toEqual({ people: 10, sources: 200, amounts: 4_800 });
  });

  it("has the background of 1.000 other people outside the organizer", async () => {
    const [row] = await admin<{ people: number; sources: number; amounts: number }[]>`
      select count(distinct s.person_id)::int as people,
             count(distinct s.id)::int as sources,
             count(*)::int as amounts
      from app.income_source s
      join app.user_profile p on p.person_id = s.person_id
      join app.income_source_amount a on a.source_id = s.id
      where p.email like ${`${BACKGROUND_TAG}-%`}`;
    expect(row).toEqual({ people: 1_000, sources: 4_000, amounts: 48_000 });
  });
});

describe("app.month_split reads the incomes by index (NFR1.6)", () => {
  it("app.month_split reads the members' incomes only through app.person_month_incomes", async () => {
    // Intent 261206, U5: app.month_split keeps its guard and delegates the computation, unchanged,
    // to private.month_split_core, which is the body that reads the incomes.
    const [outer] = await admin<{ body: string }[]>`
      select prosrc as body from pg_proc where oid = 'app.month_split(uuid, text)'::regprocedure`;
    expect(outer!.body).toContain("private.month_split_core(");
    expect(outer!.body).not.toMatch(/app\.income_source/);
    const [row] = await admin<{ body: string }[]>`
      select prosrc as body from pg_proc
      where oid = 'private.month_split_core(uuid, text)'::regprocedure`;
    expect(row!.body).toContain("app.person_month_incomes(");
    expect(row!.body).not.toMatch(/app\.income_source/);
    // And the month of the volume has every member with income (the reader really runs).
    const split = await monthSplitAs(appServer, member, big.organizerId, month);
    expect(JSON.stringify(split)).not.toContain("no-income");
  });

  it("the body of app.person_month_incomes for the 10 members has no sequential scan on the income tables", async () => {
    const [row] = await admin<{ body: string }[]>`
      select prosrc as body from pg_proc
      where oid = 'app.person_month_incomes(uuid[], date, date)'::regprocedure`;
    const people = big.members.map((m) => `'${m.person.id}'`).join(", ");
    const body = row!.body
      .replace(/\bp_people\b/g, `array[${people}]::uuid[]`)
      .replace(/\bp_from\b/g, `'${month}-01'::date`)
      .replace(/\bp_to\b/g, `'${month}-01'::date`)
      .trim()
      .replace(/;$/, "");
    const plan = summary(await admin.unsafe(`explain (format json) ${body}`));
    expect(plan.unboundedAmountScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toEqual(
      expect.arrayContaining(["income_source_person_idx", "income_source_amount_pkey"]),
    );
  });
});

describe("the source list and the amount in force, as the person (NFR1.6, NFR1.2)", () => {
  it("the source list reads the person's sources through income_source_person_idx", async () => {
    const plan = summary(await explainAsMember(buildListSourcesQuery()));
    expect(plan.unboundedAmountScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toContain("income_source_person_idx");
  });

  it("the source list reads the amounts of her sources through the (source, from_month) key", async () => {
    const plan = summary(await explainAsMember(buildListAmountsQuery()));
    expect(plan.unboundedAmountScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toEqual(
      expect.arrayContaining(["income_source_person_idx", "income_source_amount_pkey"]),
    );
  });

  it("the amount in force of each month is found through the (source, from_month) key", async () => {
    const plan = summary(await explainAsMember(buildMonthTotalsQuery(first, month)));
    expect(plan.unboundedAmountScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toEqual(
      expect.arrayContaining(["income_source_person_idx", "income_source_amount_pkey"]),
    );
  });
});
