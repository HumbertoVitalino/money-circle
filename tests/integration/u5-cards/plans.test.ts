import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDatabase } from "@/platform/db/client";
import { arrangeCardsVolume, type CardsVolume, dropCardsVolume } from "../support/cards-volume";
import { adminSql, createAuthUser } from "../support/db";
import { shiftMonth } from "../support/ledger";

// Intent 261206, U5 (NFR1.51, NFR1.55; performance-design.md): with the reference volume of Q1 of
// U5 and the 1.000 background cards with their purchases, after VACUUM ANALYZE, the plans of the
// queries of app.card_invoice (run as the migration owner, the role it runs as, with the caller's
// claims set) make no Seq Scan on the large tables, app.transaction and app.installment_purchase,
// and read the purchases of the card by transaction_card_month_idx. The payment and transfer
// tables are small: for them only the indexes are checked in the catalog (NFR1.51, R-04).
const admin = adminSql();
const LARGE_TABLES = ["transaction", "installment_purchase"];
const SLOW = 1_800_000;

let volume: CardsVolume;

beforeAll(async () => {
  const person = await createAuthUser("u5plan", "Rafa");
  volume = await arrangeCardsVolume(admin, person);
}, SLOW);

afterAll(async () => {
  if (volume) await dropCardsVolume(admin, volume);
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
      .filter((relation) => relation !== undefined && LARGE_TABLES.includes(relation)),
    indexes: [...new Set(nodes.map((n) => n["Index Name"]).filter((i) => i !== undefined))],
  };
}

/** EXPLAIN as the migration owner with the person's claims, as inside the restricted function. */
function explainAs(personId: string, text: string) {
  return admin.begin(async (tx) => {
    const claims = JSON.stringify({ sub: personId, role: "authenticated" });
    await tx`select set_config('request.jwt.claims', ${claims}, true)`;
    return tx.unsafe(`explain (format json) ${text}`);
  });
}

const month = () => shiftMonth(volume.month, -1);

describe("the plans of app.card_invoice (NFR1.51)", () => {
  it("the total and the sum of the not visible ones read the card by its index", async () => {
    for (const personId of [volume.person.id, volume.guestId]) {
      const plan = summary(
        await explainAs(
          personId,
          `
          with purchases as (
            select t.*,
                   exists (
                     select 1 from app.membership m
                     where m.organizer_id = t.organizer_id
                       and m.person_id = (select auth.uid())
                       and m.status = 'active'
                   ) as visible
            from app.transaction t
            where t.card_id = '${volume.cardId}'::uuid
              and t.invoice_month = '${month()}'
          )
          select coalesce(sum(p.amount_cents), 0)::bigint,
                 coalesce(sum(p.amount_cents) filter (where not p.visible), 0)::bigint
          from purchases p`,
        ),
      );
      expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
      expect(plan.indexes, JSON.stringify(plan)).toContain("transaction_card_month_idx");
    }
  });

  it("the visible purchases item by item, with their installments, read by index", async () => {
    for (const personId of [volume.person.id, volume.guestId]) {
      const plan = summary(
        await explainAs(
          personId,
          `
          select t.id, t.amount_cents, ip.installment_count, o.name, owner_m.display_name
          from app.transaction t
          join app.organizer o on o.id = t.organizer_id
          join app.membership me
            on me.organizer_id = t.organizer_id and me.person_id = (select auth.uid())
           and me.status = 'active'
          left join app.installment_purchase ip on ip.id = t.installment_purchase_id
          left join app.membership owner_m on owner_m.id = t.owner_membership_id
          where t.card_id = '${volume.cardId}'::uuid
            and t.invoice_month = '${month()}'
          order by o.kind desc, o.name, o.id, t.occurred_on desc, t.created_at desc, t.id desc`,
        ),
      );
      expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
      expect(plan.indexes, JSON.stringify(plan)).toContain("transaction_card_month_idx");
    }
  });

  it("the whole purchases of the guest's share read the card by its index", async () => {
    const plan = summary(
      await explainAs(
        volume.guestId,
        `
        select t.organizer_id, t.amount_cents, t.ownership, o.kind, o.personal_owner_id
        from app.transaction t
        join app.organizer o on o.id = t.organizer_id
        where t.card_id = '${volume.cardId}'::uuid
          and t.invoice_month = '${month()}'`,
      ),
    );
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toContain("transaction_card_month_idx");
  });

  it("the payment and transfer tables have their index by card and month (R-04)", async () => {
    const rows = await admin<{ table: string; name: string; columns: string }[]>`
      select t.relname as table, c.relname as name,
             (select string_agg(a.attname, ',' order by k.ord)
                from unnest(i.indkey) with ordinality as k(attnum, ord)
                join pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.attnum) as columns
      from pg_index i
      join pg_class c on c.oid = i.indexrelid
      join pg_class t on t.oid = i.indrelid
      join pg_namespace n on n.oid = t.relnamespace
      where n.nspname = 'app' and t.relname in ('invoice_payment', 'invoice_transfer')`;
    const byTable = (table: string) => rows.filter((r) => r.table === table).map((r) => r.columns);
    expect(byTable("invoice_payment")).toContain("card_id,invoice_month");
    expect(byTable("invoice_transfer")).toContain("card_id,invoice_month");
  });
});
