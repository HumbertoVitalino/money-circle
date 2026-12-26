import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildMyMonthExpensesQuery } from "@/ledger/infrastructure/transaction-repository";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { monthBounds } from "@/shared-kernel/month-ref";
import {
  arrangeBalanceVolume,
  type BalanceVolume,
  dropBalanceVolume,
  REFERENCE_SIZE,
} from "../support/balance-volume";
import { adminSql, createAuthUser } from "../support/db";
import { explainOf } from "../support/explain";

// Intent 261206, U4 (NFR1.39, NFR1.43; performance-design.md): with the reference volume of Q1
// and the 1.000 background organizers, after VACUUM ANALYZE, the plans of the body of
// app.my_share_inputs (run as the migration owner, the role it runs as, with the person's claims
// set), of the windows of private.my_membership_windows and of the month list of all her
// organizers make no Seq Scan on app.transaction, app.recurring_series nor
// app.installment_purchase.
const admin = adminSql();
const LEDGER_TABLES = ["transaction", "recurring_series", "installment_purchase"];
const SLOW = 900_000;

let volume: BalanceVolume;

beforeAll(async () => {
  const person = await createAuthUser("u4plan", "Pessoa de Referência");
  volume = await arrangeBalanceVolume(admin, person);
}, SLOW);

afterAll(async () => {
  if (volume) await dropBalanceVolume(admin, volume);
  await closeDatabase();
}, SLOW);

interface PlanNode {
  "Node Type": string;
  "Relation Name"?: string;
  "Index Name"?: string;
  Plans?: PlanNode[];
}

function summary(explain: unknown) {
  const rows = explain as { "QUERY PLAN": { Plan: PlanNode }[] }[];
  const nodes: PlanNode[] = [];
  const visit = (node: PlanNode) => {
    nodes.push(node);
    for (const child of node.Plans ?? []) visit(child);
  };
  for (const row of rows) for (const plan of row["QUERY PLAN"]) visit(plan.Plan);
  return {
    seqScans: nodes
      .filter((n) => n["Node Type"] === "Seq Scan")
      .map((n) => n["Relation Name"])
      .filter((relation) => relation !== undefined && LEDGER_TABLES.includes(relation)),
    indexes: [...new Set(nodes.map((n) => n["Index Name"]).filter((i) => i !== undefined))],
  };
}

/** EXPLAIN as the migration owner with the person's claims, as inside a restricted function. */
function explainWithClaims(text: string) {
  return admin.begin(async (tx) => {
    const claims = JSON.stringify({ sub: volume.person.id, role: "authenticated" });
    await tx`select set_config('request.jwt.claims', ${claims}, true)`;
    return tx.unsafe(`explain (format json) ${text}`);
  });
}

describe("the volume (Q1)", () => {
  it("has her 3 shared organizers of 10.000 expenses, her Pessoal, her income and the background", async () => {
    const [row] = await admin<
      {
        expenses: number;
        personal: number;
        series: number;
        purchases: number;
        sources: number;
        adjustments: number;
        oneOffs: number;
        background: number;
      }[]
    >`
      select (select count(*)::int from app.transaction
                where organizer_id = any(${volume.casas}::uuid[]) and recurring_series_id is null
                  and installment_purchase_id is null) as expenses,
             (select count(*)::int from app.transaction
                where organizer_id = ${volume.pessoal}) as personal,
             (select count(*)::int from app.recurring_series
                where organizer_id = any(${volume.casas}::uuid[])) as series,
             (select count(*)::int from app.installment_purchase
                where organizer_id = any(${volume.casas}::uuid[])) as purchases,
             (select count(*)::int from app.income_source where person_id = ${volume.person.id})
               as sources,
             (select count(*)::int from app.income_source_adjustment a
                join app.income_source s on s.id = a.source_id
                where s.person_id = ${volume.person.id}) as adjustments,
             (select count(*)::int from app.income_one_off where person_id = ${volume.person.id})
               as "oneOffs",
             (select count(*)::int from app.user_profile where email like ${`${volume.tag}-fundo-%`})
               as background`;
    expect(row).toEqual({
      expenses: 3 * REFERENCE_SIZE.expenses,
      personal: REFERENCE_SIZE.personal,
      series: 3 * 20,
      purchases: 3 * 50,
      sources: 3,
      adjustments: REFERENCE_SIZE.months,
      oneOffs: REFERENCE_SIZE.months,
      background: REFERENCE_SIZE.background,
    });
  });
});

describe("the plans of U4 (NFR1.39)", () => {
  it("the body of app.my_share_inputs over 36 months reads app.transaction by organizer and date", async () => {
    const from = `${volume.first}-01`;
    const to = `${volume.month}-01`;
    // The query of the function, with its two dates in place of the checked parameters.
    const plan = summary(
      await explainWithClaims(`
        with w as (
          select mw.organizer_id, mw.membership_id, mw.ended, o.kind,
                 greatest('${from}'::date, coalesce(mw.from_month, '${from}'::date)) as lo,
                 (least('${to}'::date, coalesce(mw.to_month, '${to}'::date))
                  + interval '1 month')::date as hi
          from private.my_membership_windows() mw
          join app.organizer o on o.id = mw.organizer_id
        )
        select w.organizer_id, to_char(t.occurred_on, 'YYYY-MM'),
               case when w.ended then null::uuid else t.category_id end,
               sum(t.amount_cents)::bigint,
               case when w.kind = 'personal' then 'full'
                    when t.ownership = 'split' then 'split'
                    when t.ownership = 'author' and t.author_membership_id = w.membership_id
                      then 'full'
                    when t.ownership = 'member' and t.owner_membership_id = w.membership_id
                         and t.confirmation_status = 'confirmed' then 'full'
                    else 'zero' end
        from w
        join app.transaction t
          on t.organizer_id = w.organizer_id and t.occurred_on >= w.lo and t.occurred_on < w.hi
        where w.lo < w.hi and t.kind = 'expense'
        group by 1, 2, 3, 5`),
    );
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    // Plan decision after Step 17 (performance-design.md): any index of app.transaction that
    // leads with organizer_id, not one index by name (the planner picks
    // transaction_category_usage_idx or transaction_organizer_list_idx by the statistics).
    const leading = await admin<{ name: string }[]>`
      select c.relname as name
      from pg_index i
      join pg_class c on c.oid = i.indexrelid
      join pg_attribute a on a.attrelid = i.indrelid and a.attnum = i.indkey[0]
      where i.indrelid = 'app.transaction'::regclass and a.attname = 'organizer_id'`;
    const byOrganizer = leading.map((row) => row.name);
    expect(byOrganizer).toContain("transaction_organizer_list_idx");
    expect(
      plan.indexes.some((name) => byOrganizer.includes(name)),
      JSON.stringify(plan),
    ).toBe(true);
  });

  it("the windows read her memberships and exits by index, whatever the background", async () => {
    const plan = summary(
      await explainWithClaims(`
        select m.organizer_id, m.id from app.membership m
        where m.person_id = (select auth.uid()) and m.status = 'active'
        union all
        select e.organizer_id, e.membership_id from app.membership_exit e
        join app.membership m on m.id = e.membership_id
        where e.person_id = (select auth.uid())`),
    );
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
  });

  it("the invalidation finds the people of an organizer by index, whatever the background (ADR-012)", async () => {
    // The body of private.balance_people_of, run in the same command as each change (NFR9.1).
    const explain = await admin.unsafe(`
      explain (format json)
      select coalesce(array_agg(distinct x.person_id), '{}'::uuid[])
      from (
        select m.person_id from app.membership m
        where m.organizer_id = '${volume.casas[0]!}'::uuid and m.status = 'active'
        union all
        select e.person_id from app.membership_exit e
        where e.organizer_id = '${volume.casas[0]!}'::uuid and e.ended_month >= '${volume.first}-01'::date
      ) x
      where x.person_id is not null`);
    const rows = explain as unknown as { "QUERY PLAN": { Plan: PlanNode }[] }[];
    const seqScans: string[] = [];
    const visit = (node: PlanNode) => {
      if (node["Node Type"] === "Seq Scan" && node["Relation Name"] === "membership") {
        seqScans.push(node["Relation Name"]);
      }
      for (const child of node.Plans ?? []) visit(child);
    };
    for (const row of rows) for (const plan of row["QUERY PLAN"]) visit(plan.Plan);
    expect(seqScans).toEqual([]);
  });

  // U5 (BR3.4) moved the month list to counting_month, read through
  // transaction_counting_month_list_idx.
  it("the month list of all her organizers is read by transaction_counting_month_list_idx (BR5.4)", async () => {
    const { fromDate, toDate } = monthBounds(volume.month);
    const explain = await withPersonTransaction(volume.person, (tx) =>
      tx.execute(explainOf(buildMyMonthExpensesQuery(tx, fromDate, toDate).toSQL())),
    );
    const plan = summary(explain);
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toContain("transaction_counting_month_list_idx");
  });
});
