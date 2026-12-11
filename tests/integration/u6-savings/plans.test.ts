import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { adminSql, createAuthUser } from "../support/db";
import {
  arrangeSavingsVolume,
  dropSavingsVolume,
  type SavingsVolume,
} from "../support/savings-volume";

// Intent 261206, U6 (NFR1.58, NFR1.60, NFR1.64; performance-design.md): with the U6 reference
// volume (20 boxes, 36 months, 30 movements a month, and the background people), after VACUUM
// ANALYZE, the plans of the reads of the repository, run as `authenticated` with the person's
// claims (Row Level Security on, as the server runs them), make no Seq Scan on
// app.savings_movement: the sums by month read savings_movement_month_idx, and the history, first
// page and next page, reads savings_movement_box_idx.
const admin = adminSql();
const SLOW = 1_800_000;

let volume: SavingsVolume;

beforeAll(async () => {
  const person = await createAuthUser("u6plan", "Ana");
  volume = await arrangeSavingsVolume(admin, person);
}, SLOW);

afterAll(async () => {
  if (volume) await dropSavingsVolume(admin, volume);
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
      .filter((n) => n["Node Type"] === "Seq Scan" && n["Relation Name"] === "savings_movement")
      .map((n) => n["Relation Name"]),
    indexes: [...new Set(nodes.map((n) => n["Index Name"]).filter((i) => i !== undefined))],
  };
}

/** EXPLAIN as `authenticated` with the person's claims, as the repository's reads run. */
function explainAs(personId: string, text: string) {
  return admin.begin(async (tx) => {
    const claims = JSON.stringify({ sub: personId, role: "authenticated" });
    await tx`select set_config('role', 'authenticated', true),
                    set_config('request.jwt.claims', ${claims}, true)`;
    return tx.unsafe(`explain (format json) ${text}`);
  });
}

describe("the plans of the Savings reads (NFR1.60)", () => {
  it("getMonthlyMovements reads the index of the month (NFR1.58)", async () => {
    const plan = summary(
      await explainAs(
        volume.person.id,
        `select to_char(m.month, 'YYYY-MM') as month,
                (sum(m.amount_cents) filter (where m.kind = 'invest'))::text,
                (sum(m.amount_cents) filter (where m.kind = 'redeem'))::text
         from app.savings_movement m
         where m.person_id = (select auth.uid())
           and m.month between '${volume.first}-01'::date and '${volume.month}-01'::date
         group by m.month order by m.month`,
      ),
    );
    expect(plan.seqScans).toEqual([]);
    expect(plan.indexes).toContain("savings_movement_month_idx");
  });

  it("the first page and the next page of the history read the index of the box (NFR1.64)", async () => {
    const boxId = volume.boxIds[0]!;
    const first = summary(
      await explainAs(
        volume.person.id,
        `select m.id, m.kind, m.amount_cents::text, to_char(m.occurred_on, 'YYYY-MM-DD')
         from app.savings_movement m where m.box_id = '${boxId}'::uuid
         order by m.occurred_on desc, m.id desc limit 51`,
      ),
    );
    expect(first.seqScans).toEqual([]);
    expect(first.indexes).toContain("savings_movement_box_idx");
    const next = summary(
      await explainAs(
        volume.person.id,
        `select m.id from app.savings_movement m
         where m.box_id = '${boxId}'::uuid
           and (m.occurred_on, m.id) < ('${volume.month}-01'::date,
                                        '00000000-0000-4000-8000-000000000000'::uuid)
         order by m.occurred_on desc, m.id desc limit 51`,
      ),
    );
    expect(next.seqScans).toEqual([]);
    expect(next.indexes).toContain("savings_movement_box_idx");
  });

  it("the restricted functions find the key by its unique index (NFR3.46)", async () => {
    const plan = summary(
      await explainAs(
        volume.person.id,
        `select * from app.savings_movement m
         where m.person_id = (select auth.uid()) and m.idempotency_key = 'vol-1-1'`,
      ),
    );
    expect(plan.seqScans).toEqual([]);
    expect(plan.indexes).toContain("savings_movement_key_uidx");
  });
});
