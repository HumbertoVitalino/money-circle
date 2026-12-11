import { type SQL, sql } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildListBetweenQuery,
  buildMyListQuery,
  buildShareInputsQuery,
} from "@/ledger/infrastructure/transaction-repository";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { monthBounds } from "@/shared-kernel/month-ref";
import { adminSql, appServerSql } from "../support/db";
import { explainOf } from "../support/explain";
import type { SplitMember } from "../support/income-split";
import { shiftMonth } from "../support/ledger";
import {
  arrangeOwnershipVolume,
  BACKGROUND_ORGANIZERS,
  dropOwnershipVolume,
  EXPENSES_PER_ORGANIZER,
  type OwnershipVolume,
} from "../support/ownership-volume";

// Intent 261206, U3 (NFR1.25, NFR1.28, NFR1.29, NFR1.31; performance-design.md): with the volume
// of Q1 and 1.000 organizers of background, after VACUUM ANALYZE, the plans of the month list and
// the owner status read (NFR1.19), of the group the answer locks and changes (NFR1.21), of the
// two lists (NFR1.22) and of the share inputs (NFR1.23) make no Seq Scan on app.transaction,
// app.recurring_series nor app.installment_purchase; the lists and the exit read the partial
// indexes of NFR1.31.
const admin = adminSql();
const appServer = appServerSql();
const LEDGER_TABLES = ["transaction", "recurring_series", "installment_purchase"];
const SLOW = 900_000;

let volume: OwnershipVolume;

beforeAll(async () => {
  volume = await arrangeOwnershipVolume(appServer, admin);
}, SLOW);

afterAll(async () => {
  if (volume) await dropOwnershipVolume(admin, volume);
  await closeDatabase();
}, SLOW);

interface PlanNode {
  "Node Type": string;
  "Relation Name"?: string;
  "Index Name"?: string;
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

function summary(explain: unknown) {
  const nodes = nodesOf(explain);
  return {
    seqScans: nodes
      .filter((n) => n["Node Type"] === "Seq Scan")
      .map((n) => n["Relation Name"])
      .filter((relation) => relation !== undefined && LEDGER_TABLES.includes(relation)),
    indexes: [...new Set(nodes.map((n) => n["Index Name"]).filter((i) => i !== undefined))],
  };
}

function explainAs(
  member: SplitMember,
  query: SQL | ((tx: PersonTx) => { toSQL(): { sql: string; params: unknown[] } }),
) {
  return withPersonTransaction(member.person, (tx) =>
    tx.execute(
      explainOf(
        typeof query === "function" ? query(tx).toSQL() : new PgDialect().sqlToQuery(query),
      ),
    ),
  );
}

/** EXPLAIN as the migration owner, the role the restricted functions run as. */
async function explainAsOwner(text: string): Promise<unknown> {
  return admin.unsafe(`explain (format json) ${text}`);
}

describe("the volume (Q1)", () => {
  it("has 10 organizers of 10.000 expenses, 50 pending, 50 refused and the background", async () => {
    const ids = volume.casas.map((c) => c.organizerId);
    const [row] = await admin<
      {
        expenses: number;
        pending: number;
        refused: number;
        series: number;
        purchases: number;
        background: number;
      }[]
    >`
      select (select count(*)::int from app.transaction
                where organizer_id = any(${ids}::uuid[]) and recurring_series_id is null
                  and installment_purchase_id is null) as expenses,
             (select count(*)::int from app.transaction
                where organizer_id = any(${ids}::uuid[]) and confirmation_status = 'pending')
               as pending,
             (select count(*)::int from app.transaction
                where organizer_id = any(${ids}::uuid[]) and confirmation_status = 'refused')
               as refused,
             (select count(*)::int from app.recurring_series where organizer_id = any(${ids}::uuid[]))
               as series,
             (select count(*)::int from app.installment_purchase
                where organizer_id = any(${ids}::uuid[])) as purchases,
             (select count(distinct m.organizer_id)::int from app.membership m
                join app.user_profile p on p.person_id = m.person_id
                where p.email like ${`${volume.tag}-%`}) as background`;
    expect(row).toEqual({
      expenses: 10 * EXPENSES_PER_ORGANIZER,
      pending: 50,
      refused: 50,
      series: 20,
      purchases: 50,
      background: BACKGROUND_ORGANIZERS,
    });
  });
});

describe("the plans as the person (NFR1.25)", () => {
  // U5 (BR3.4) moved the month list to counting_month, read through
  // transaction_counting_month_list_idx.
  it("the month list is read by transaction_counting_month_list_idx, and the owner status is read by key (NFR1.19)", async () => {
    const reader = volume.people[3]!;
    const { fromDate, toDate } = monthBounds(volume.month);
    const list = summary(
      await explainAs(reader, (tx) =>
        buildListBetweenQuery(tx, {
          organizerId: volume.casas[0]!.organizerId,
          fromDate,
          toDate,
          position: null,
          limit: 51,
        }),
      ),
    );
    expect(list.seqScans, JSON.stringify(list)).toEqual([]);
    expect(list.indexes, JSON.stringify(list)).toContain("transaction_counting_month_list_idx");
    const owners = volume.people.map((p) => p.membershipId);
    const status = summary(
      await explainAs(
        reader,
        sql`select id, status from app.membership where id in (${sql.join(
          owners.map((id) => sql`${id}::uuid`),
          sql`, `,
        )})`,
      ),
    );
    expect(status.indexes, JSON.stringify(status)).toContain("membership_pkey");
  });

  it.each(["pending", "refused"] as const)(
    "the %s list reads the partial index, never the 10.000 expenses of each organizer (NFR1.22, NFR1.31)",
    async (status) => {
      const plan = summary(await explainAs(volume.people[1]!, buildMyListQuery(status)));
      expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
      expect(plan.indexes, JSON.stringify(plan)).toContain(
        status === "pending" ? "transaction_pending_owner_idx" : "transaction_refused_author_idx",
      );
    },
  );

  it("the share inputs of 12 months read by organizer and date (NFR1.23)", async () => {
    const from = monthBounds(shiftMonth(volume.month, -11)).fromDate;
    const to = monthBounds(volume.month).toDate;
    const plan = summary(await explainAs(volume.people[2]!, buildShareInputsQuery(from, to)));
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toContain("transaction_organizer_list_idx");
  });
});

describe("the plans of the restricted functions (NFR1.21, NFR1.24, NFR1.31)", () => {
  it("the group of an answer is locked and changed by index, in a series and in a purchase", async () => {
    const owner = volume.casas[0]!.members[1]!.membershipId;
    const series = volume.seriesIds[1]!;
    const purchase = volume.purchaseIds[0]!;
    const statements = [
      // (4) of app.answer_expense_confirmation: the group, by id.
      `select 1 from app.transaction t
       where (t.recurring_series_id = '${series}' or t.installment_purchase_id = '${purchase}')
         and t.ownership = 'member' and t.owner_membership_id = '${owner}'
         and t.confirmation_status = 'pending'
       order by t.id for update`,
      `update app.recurring_series s set confirmation_status = 'confirmed'
       where s.id = '${series}' and s.ownership = 'member'
         and s.owner_membership_id = '${owner}' and s.confirmation_status = 'pending'`,
      `update app.installment_purchase p set confirmation_status = 'confirmed'
       where p.id = '${purchase}' and p.ownership = 'member'
         and p.owner_membership_id = '${owner}' and p.confirmation_status = 'pending'`,
      `update app.transaction t set confirmation_status = 'confirmed'
       where (t.id = '${series}' or t.recurring_series_id = '${series}'
              or t.installment_purchase_id = '${purchase}')
         and t.ownership = 'member' and t.owner_membership_id = '${owner}'
         and t.confirmation_status = 'pending'`,
    ];
    for (const statement of statements) {
      const plan = summary(await explainAsOwner(statement));
      expect(plan.seqScans, `${statement}\n${JSON.stringify(plan)}`).toEqual([]);
    }
  });

  it("the exit reads the pending of the membership by the partial index (NFR1.24)", async () => {
    const owner = volume.casas[0]!.members[1]!.membershipId;
    const plan = summary(
      await explainAsOwner(`update app.transaction t set confirmation_status = 'refused'
                            where t.owner_membership_id = '${owner}'
                              and t.confirmation_status = 'pending'`),
    );
    expect(plan.seqScans, JSON.stringify(plan)).toEqual([]);
    expect(plan.indexes, JSON.stringify(plan)).toContain("transaction_pending_owner_idx");
  });
});
