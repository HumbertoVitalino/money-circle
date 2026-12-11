import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDatabase } from "@/platform/db/client";
import {
  arrangeBenefitsVolume,
  BENEFITS_REFERENCE_SIZE,
  type BenefitsVolume,
  dropBenefitsVolume,
} from "../support/benefits-volume";
import { adminSql, createAuthUser } from "../support/db";

// Intent 261206, U7 (NFR1.66; performance-design.md): with the U7 reference volume (two benefits,
// 36 months of 40 expenses paid with them in three organizers, 24 recharges each, and 200
// background people with the same profile), after VACUUM ANALYZE, the plans of the bodies of
// app.my_benefit_balances and app.my_benefit_usage, and of app.my_share_inputs without the expenses
// paid with a benefit, run as the migration owner (the role the restricted functions run as) with
// the person's claims, make no Seq Scan on app.transaction. The two reads go through the partial
// index transaction_paid_with_benefit_idx.
const admin = adminSql();
const SLOW = 1_800_000;

let volume: BenefitsVolume;

beforeAll(async () => {
  const person = await createAuthUser("u7plan", "Ana");
  volume = await arrangeBenefitsVolume(admin, person);
}, SLOW);

afterAll(async () => {
  if (volume) await dropBenefitsVolume(admin, volume);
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
      .filter((n) => n["Node Type"] === "Seq Scan" && n["Relation Name"] === "transaction")
      .map((n) => n["Relation Name"]),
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

describe("the volume of U7", () => {
  it("has her two benefits, 24 recharges each and 40 expenses a month, and the background", async () => {
    const [row] = await admin<
      { benefits: number; recharges: number; expenses: number; background: number }[]
    >`
      select
        (select count(*)::int from app.benefit where person_id = ${volume.person.id}) as benefits,
        (select count(*)::int from app.benefit_recharge where person_id = ${volume.person.id})
          as recharges,
        (select count(*)::int from app.transaction
          where paid_with_benefit_id in (${volume.vrId}, ${volume.vaId})) as expenses,
        (select count(*)::int from app.user_profile where email like ${`${volume.tag}-fundo-%`})
          as background`;
    expect(row).toEqual({
      benefits: 2,
      recharges: 2 * BENEFITS_REFERENCE_SIZE.rechargesPerBenefit,
      expenses: BENEFITS_REFERENCE_SIZE.months * BENEFITS_REFERENCE_SIZE.expensesPerMonth,
      background: BENEFITS_REFERENCE_SIZE.background,
    });
  });
});

describe("the plans of the Benefits reads (NFR1.66)", () => {
  it("the body of app.my_benefit_balances reads app.transaction by the partial index", async () => {
    // The function is `language sql`: its body is one query, explained as it is stored.
    const [fn] = await admin<{ body: string }[]>`
      select prosrc as body from pg_proc
      where oid = 'app.my_benefit_balances()'::regprocedure`;
    const plan = summary(await explainWithClaims(fn!.body.trim().replace(/;$/, "")));
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toContain("transaction_paid_with_benefit_idx");
  });

  it("the body of app.my_benefit_usage for one month reads the partial index", async () => {
    const from = `${volume.month}-01`;
    // The query of the function, with the benefit and the month in place of its parameters.
    const plan = summary(
      await explainWithClaims(`
        with used as (
          select t.organizer_id, t.category_id, t.amount_cents,
                 exists (
                   select 1 from app.membership m
                   where m.organizer_id = t.organizer_id
                     and m.person_id = (select auth.uid())
                     and m.status = 'active'
                 ) as active
          from app.transaction t
          join app.benefit b on b.id = t.paid_with_benefit_id and b.person_id = (select auth.uid())
          where t.paid_with_benefit_id = '${volume.vrId}'::uuid
            and t.kind = 'expense'
            and t.occurred_on >= '${from}'::date
            and t.occurred_on < ('${from}'::date + interval '1 month')::date
        )
        select case when u.active then u.organizer_id end,
               case when u.active then u.category_id end,
               sum(u.amount_cents)::bigint,
               count(*)::integer
        from used u
        group by 1, 2
        order by 3 desc, 1 nulls last, 2 nulls last`),
    );
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toContain("transaction_paid_with_benefit_idx");
  });

  it("the body of app.my_share_inputs without the paid expenses keeps reading by organizer (NFR3.50)", async () => {
    const from = `${volume.first}-01`;
    const to = `${volume.month}-01`;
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
        select w.organizer_id, w.kind, to_char(t.counting_month::timestamp, 'YYYY-MM'),
               case when w.ended then null::uuid else t.category_id end,
               sum(t.amount_cents)::bigint,
               case when w.kind = 'personal' then 'full'
                    when t.ownership = 'split' then 'split'
                    when t.ownership = 'author' and t.author_membership_id = w.membership_id
                      then 'full'
                    when t.ownership = 'member' and t.owner_membership_id = w.membership_id
                         and t.confirmation_status = 'confirmed' then 'full'
                    else 'zero' end,
               w.ended
        from w
        join app.transaction t
          on t.organizer_id = w.organizer_id
         and t.counting_month >= w.lo
         and t.counting_month < w.hi
        where w.lo < w.hi
          and t.kind = 'expense'
          and t.paid_with_benefit_id is null
        group by 1, 2, 3, 4, 6, 7`),
    );
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
  });
});
