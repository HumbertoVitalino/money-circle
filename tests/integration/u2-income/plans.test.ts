import { type SQL, sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildAdjustmentsQuery,
  buildMonthTotalsQuery,
  buildOneOffsQuery,
  buildOneOffTotalsQuery,
} from "@/personal-income/infrastructure/income-source-repository";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql } from "../support/db";
import { explainOf } from "../support/explain";
import {
  arrangeBulkSources,
  arrangeSplitCasa,
  giveConsent,
  type SplitCasa,
  type SplitMember,
  vacuumAnalyze,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import { arrangeShared } from "../support/organizers";

// Intent 261206, U2, NFR1.15, NFR1.12 and the plan part of NFR1.17 (scalability-requirements;
// scalability-design): the adjustment of a source in a month is found by the (source_id, month)
// primary key, the one-off incomes of a person in a range of dates by the (person_id,
// received_on) index, and app.my_month_split_targets reads the memberships and the frozen months
// by index. The reference volume of U2 for the measured person (Mia): 20 open and 20 ended
// sources with 24 changes each and an adjustment in each of the last 120 months, 50 one-off
// incomes a month for 120 months (6.000) and 10 shared organizers with 36 frozen months each.
// Background, as the lesson of NFR1.6 in U1: 1.000 other people, each with 4 sources, 12
// adjustments, 120 one-off incomes and a shared organizer with 12 frozen months, written in bulk
// by the migration owner and deleted at the end. Then `vacuum analyze`; no sequential scan on the
// two new tables, on the memberships nor on the frozen months.
const admin = adminSql();
const appServer = appServerSql();

const NEW_TABLES = ["income_source_adjustment", "income_one_off"];
const TARGET_TABLES = ["membership", "split_snapshot"];
const TAG = `u2plan-${crypto.randomUUID().slice(0, 8)}`;

let month: string;
let first: string;
let casa: SplitCasa;
let mia: SplitMember;

async function arrangeBackground(): Promise<void> {
  await admin`
    with people as (
      insert into auth.users (id, aud, role, email, created_at, updated_at)
      select gen_random_uuid(), 'authenticated', 'authenticated', ${TAG} || '-' || g || '@teste.local',
             now(), now()
      from generate_series(1, 1000) as g
      returning id, email
    ),
    profiles as (
      insert into app.user_profile (person_id, display_name, email, activated_at)
      select id, 'Pessoa de fora', email, now() from people
      returning person_id
    ),
    sources as (
      insert into app.income_source (person_id, name, start_month)
      select p.person_id, 'Fonte ' || k, ${`${first}-01`}::date
      from profiles p, generate_series(1, 4) as k
      returning id, person_id, start_month
    ),
    amounts as (
      insert into app.income_source_amount (source_id, from_month, amount_cents)
      select s.id, s.start_month, 100000 from sources s
      returning source_id
    ),
    adjustments as (
      insert into app.income_source_adjustment (source_id, month, amount_cents)
      select s.id, (s.start_month + make_interval(months => 100 + k))::date, 50000
      from sources s, generate_series(0, 2) as k
      returning source_id
    )
    insert into app.income_one_off (person_id, received_on, amount_cents, description,
                                    idempotency_key)
    select p.person_id, (${`${first}-01`}::date + k), 1000 + k, 'Avulsa', 'k' || k
    from profiles p, generate_series(0, 119) as k`;
  // A shared organizer of each with its owner membership and 12 frozen months.
  await admin`
    with people as (
      select person_id from app.user_profile where email like ${`${TAG}-%`}
    ),
    organizers as (
      insert into app.organizer (name, kind)
      select 'Fundo ' || person_id, 'shared' from people
      returning id, name
    ),
    memberships as (
      insert into app.membership (organizer_id, person_id, role, status)
      select o.id, p.person_id, 'owner', 'active'
      from organizers o join people p on o.name = 'Fundo ' || p.person_id
      returning id, organizer_id
    )
    insert into app.split_snapshot (organizer_id, month, split_total_cents, reason_membership_id,
                                    reason)
    select m.organizer_id, to_char((${`${first}-01`}::date + make_interval(months => k)), 'YYYY-MM'),
           1000, m.id, 'left'
    from memberships m, generate_series(0, 11) as k`;
}

afterAll(async () => {
  const people = admin`select person_id from app.user_profile where email like ${`${TAG}-%`}`;
  await admin`delete from app.split_snapshot where organizer_id in (
                select organizer_id from app.membership where person_id in (${people}))`;
  const organizers = await admin<{ id: string }[]>`
    select organizer_id as id from app.membership where person_id in (${people})`;
  await admin`delete from app.membership where person_id in (${people})`;
  await admin`delete from app.organizer where id = any(${organizers.map((o) => o.id)}::uuid[])`;
  await admin`delete from app.income_one_off where person_id in (${people})`;
  await admin`delete from app.income_source where person_id in (${people})`;
  // Intent 261206, U4 (ADR-012): the deletes above mark the stored summary of these people.
  await admin`delete from app.balance_month_summary where person_id in (${people})`;
  await admin`delete from app.balance_dirty_log where person_id in (${people})`;
  await admin`delete from app.user_profile where email like ${`${TAG}-%`}`;
  await admin`delete from auth.users where email like ${`${TAG}-%`}`;
  await closeDatabase();
});

beforeAll(async () => {
  month = await currentMonth(admin);
  first = shiftMonth(month, -119);
  casa = await arrangeSplitCasa(appServer, admin, ["Mia", "Rui"]);
  mia = casa.members[0]!;
  await arrangeBulkSources(admin, casa, mia, {
    firstMonth: first,
    count: 20,
    changes: 24,
    ended: 20,
  });
  await admin`
    insert into app.income_source_adjustment (source_id, month, amount_cents)
    select s.id, (${`${first}-01`}::date + make_interval(months => k))::date, 1000 + k
    from app.income_source s, generate_series(0, 119) as k
    where s.person_id = ${mia.person.id}`;
  await admin`
    insert into app.income_one_off (person_id, received_on, amount_cents, description,
                                    idempotency_key)
    select ${mia.person.id}::uuid,
           (${`${first}-01`}::date + make_interval(months => k))::date + (j % 28),
           100 + j, 'Avulsa ' || j, 'mia-' || k || '-' || j
    from generate_series(0, 119) as k, generate_series(1, 50) as j`;
  // 10 shared organizers with her consent and 36 frozen months each.
  const organizers = [casa.organizerId];
  for (let i = 1; i < 10; i += 1) {
    const other = await arrangeShared(appServer, mia.person, `Grupo ${i}`);
    await giveConsent(appServer, other, {
      person: mia.person,
      membershipId: other.ownerMembershipId,
    });
    organizers.push(other.organizerId);
  }
  await admin`insert into app.income_sharing_settings (membership_id, organizer_id)
              values (${mia.membershipId}, ${casa.organizerId})
              on conflict (membership_id) do nothing`;
  await admin`
    insert into app.split_snapshot (organizer_id, month, split_total_cents, reason_membership_id,
                                    reason)
    select m.organizer_id, to_char((${`${shiftMonth(month, -36)}-01`}::date
                                    + make_interval(months => k)), 'YYYY-MM'),
           1000, m.id, 'left'
    from app.membership m, generate_series(0, 35) as k
    where m.person_id = ${mia.person.id} and m.organizer_id = any(${organizers}::uuid[])`;
  await arrangeBackground();
  await vacuumAnalyze(admin, [
    "app.income_source",
    "app.income_source_amount",
    "app.income_source_adjustment",
    "app.income_one_off",
    "app.user_profile",
    "app.organizer",
    "app.membership",
    "app.income_sharing_settings",
    "app.split_snapshot",
  ]);
}, 600_000);

interface PlanNode {
  "Node Type": string;
  "Relation Name"?: string;
  "Index Name"?: string;
  "Index Cond"?: string;
  Plans?: PlanNode[];
}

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

function summary(explain: unknown, tables: readonly string[] = NEW_TABLES) {
  const nodes = nodesOf(explain);
  return {
    seqScans: nodes
      .filter((n) => n["Node Type"] === "Seq Scan")
      .map((n) => n["Relation Name"])
      .filter((relation) => relation !== undefined && tables.includes(relation)),
    oneOffReads: nodes
      .filter((n) => n["Relation Name"] === "income_one_off")
      .map((n) => ({ type: n["Node Type"], index: n["Index Name"], cond: n["Index Cond"] ?? "" })),
    indexes: [...new Set(nodes.map((n) => n["Index Name"]).filter((i) => i !== undefined))],
  };
}

function explainAsMia(query: SQL): Promise<unknown> {
  return withPersonTransaction(mia.person, (tx) =>
    tx.execute(explainOf(new PgDialect().sqlToQuery(query))),
  );
}

describe("the volume (NFR1.15)", () => {
  it("has Mia's reference volume and the background", async () => {
    const [row] = await admin<
      {
        sources: number;
        adjustments: number;
        oneOffs: number;
        targets: number;
        background: number;
      }[]
    >`
      select (select count(*)::int from app.income_source where person_id = ${mia.person.id})
               as sources,
             (select count(*)::int from app.income_source_adjustment j
                join app.income_source s on s.id = j.source_id
                where s.person_id = ${mia.person.id}) as adjustments,
             (select count(*)::int from app.income_one_off where person_id = ${mia.person.id})
               as "oneOffs",
             (select count(*)::int from app.split_snapshot s
                join app.membership m on m.organizer_id = s.organizer_id
                where m.person_id = ${mia.person.id}) as targets,
             (select count(*)::int from app.income_one_off o
                join app.user_profile p on p.person_id = o.person_id
                where p.email like ${`${TAG}-%`}) as background`;
    expect(row).toEqual({
      sources: 40,
      adjustments: 4_800,
      oneOffs: 6_000,
      targets: 360,
      background: 120_000,
    });
  });
});

describe("the reads of R4 and of the totals, as the person (NFR1.15, NFR1.12)", () => {
  it("the adjustments of a month are read by the (source_id, month) key", async () => {
    const plan = summary(await explainAsMia(buildAdjustmentsQuery(month)));
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toContain("income_source_adjustment_pkey");
  });

  it("the one-off incomes of a month are an index range on (person_id, received_on)", async () => {
    const plan = summary(await explainAsMia(buildOneOffsQuery(month)));
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.oneOffReads.length, JSON.stringify(plan)).toBeGreaterThan(0);
    for (const read of plan.oneOffReads) {
      expect(read.index, JSON.stringify(plan)).toBe("income_one_off_person_received_idx");
      expect(read.cond, JSON.stringify(plan)).toMatch(/received_on >=/);
      expect(read.cond, JSON.stringify(plan)).toMatch(/received_on </);
    }
  });

  it("the one-off totals of 12 months read only the range by the index (NFR1.12)", async () => {
    const plan = summary(await explainAsMia(buildOneOffTotalsQuery(shiftMonth(month, -11), month)));
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    for (const read of plan.oneOffReads) {
      expect(read.index, JSON.stringify(plan)).toBe("income_one_off_person_received_idx");
      expect(read.cond, JSON.stringify(plan)).toMatch(/received_on >=.*received_on </);
    }
    // Up to 600 rows of her 6.000: only the 12 months are read.
    const analyzed = await withPersonTransaction(mia.person, (tx) => {
      const query = new PgDialect().sqlToQuery(
        buildOneOffTotalsQuery(shiftMonth(month, -11), month),
      );
      const explained = explainOf(query);
      const text = new PgDialect()
        .sqlToQuery(explained)
        .sql.replace("explain (format json)", "explain (analyze, format json)");
      return tx.execute(sql.raw(text));
    });
    const reads = nodesOf(analyzed).filter((n) => n["Relation Name"] === "income_one_off");
    expect(reads.length).toBeGreaterThan(0);
    for (const node of reads) {
      expect((node as { "Actual Rows"?: number })["Actual Rows"]).toBeLessThanOrEqual(600);
    }
  });

  it("the month totals with the adjustment have no sequential scan on the new tables", async () => {
    const plan = summary(await explainAsMia(buildMonthTotalsQuery(shiftMonth(month, -11), month)));
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toContain("income_source_adjustment_pkey");
  });
});

describe("the restricted functions (NFR1.15, NFR1.17)", () => {
  it("the body of app.person_month_incomes reads the adjustment by its key", async () => {
    const [row] = await admin<{ body: string }[]>`
      select prosrc as body from pg_proc
      where oid = 'app.person_month_incomes(uuid[], date, date)'::regprocedure`;
    const people = casa.members.map((m) => `'${m.person.id}'`).join(", ");
    const body = row!.body
      .replace(/\bp_people\b/g, `array[${people}]::uuid[]`)
      .replace(/\bp_from\b/g, `'${month}-01'::date`)
      .replace(/\bp_to\b/g, `'${month}-01'::date`)
      .trim()
      .replace(/;$/, "");
    const plan = summary(await admin.unsafe(`explain (format json) ${body}`));
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toContain("income_source_adjustment_pkey");
  });

  it("the query of app.my_month_split_targets reads memberships and frozen months by index", async () => {
    const [row] = await admin<{ body: string }[]>`
      select prosrc as body from pg_proc
      where oid = 'app.my_month_split_targets(date)'::regprocedure`;
    const query = /return query([\s\S]*?);\s*end;/.exec(row!.body)?.[1];
    expect(query).toBeDefined();
    const text = query!.replace(/\bp_month\b/g, `'${month}-01'::date`);
    const claims = JSON.stringify({ sub: mia.person.id, role: "authenticated" });
    const explain = await admin.begin(async (tx) => {
      await tx`select set_config('request.jwt.claims', ${claims}, true)`;
      return tx.unsafe(`explain (format json) ${text}`);
    });
    const plan = summary(explain, TARGET_TABLES);
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toEqual(
      expect.arrayContaining([
        "membership_person_status_idx",
        "split_snapshot_organizer_month_key",
      ]),
    );
  });
});
