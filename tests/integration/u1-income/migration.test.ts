import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAppServerPassword } from "../../../scripts/local-env.mjs";
import { adminSql, appServerSql, asPerson, expectDbError, SQLSTATE, type Sql } from "../support/db";
import {
  arrangeLegacyExpense,
  arrangeSplitCasa,
  giveConsent,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// Intent 261206, U1 (BR4.3, BR4.4, AC1.5.2–AC1.5.4, NFR10.1): the single migration that discards
// the per-membership incomes, the incomes recorded as transactions and the consents, and keeps
// every expense and frozen month. The database goes back to the migration before U1, demo data is
// written in that old structure, and only then the U1 migration is applied. It is also applied
// on an empty database (produção never had data), and both end with the same structure.
// This file resets the local database twice; it leaves it with every migration applied, as the
// global setup does, so the other files are not affected.
const BEFORE_U1 = "20261204011300";

function resetTo(version: string): void {
  execSync(`npx supabase db reset --no-seed --version ${version}`, { stdio: "pipe" });
}

function applyU1(): void {
  execSync("npx supabase migration up --local", { stdio: "pipe" });
}

async function waitForAuth(): Promise<void> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${process.env.SUPABASE_URL}/auth/v1/health`, {
        headers: { apikey: process.env.SUPABASE_PUBLISHABLE_KEY ?? "" },
        signal: AbortSignal.timeout(2_000),
      });
      if (response.ok) return;
    } catch {
      // Restarting: try again.
    }
    await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  throw new Error("Supabase Auth did not come back after the reset");
}

/** The structure of the `app` schema: columns, constraints, policies and function bodies. */
async function structureOf(admin: Sql): Promise<string[]> {
  const rows = await admin<{ line: string }[]>`
    select 'column ' || table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable
             as line
      from information_schema.columns where table_schema = 'app'
    union all
    select 'constraint ' || conrelid::regclass || ' ' || conname || ' ' || pg_get_constraintdef(oid)
      from pg_constraint where connamespace = 'app'::regnamespace
    union all
    select 'policy ' || tablename || ' ' || policyname || ' ' || coalesce(qual, '') || ' '
             || coalesce(with_check, '')
      from pg_policies where schemaname = 'app'
    union all
    select 'function ' || p.oid::regprocedure || ' ' || md5(p.prosrc)
      from pg_proc p where p.pronamespace in ('app'::regnamespace, 'private'::regnamespace)
    order by 1`;
  return rows.map((r) => r.line);
}

let emptyStructure: string[];
let admin: Sql;
let appServer: Sql;
let casa: SplitCasa;
let ana: SplitMember;
let beto: SplitMember;
let past: string;
let expenseIds: string[];

beforeAll(async () => {
  // BR4.4: from an empty database.
  resetTo(BEFORE_U1);
  applyU1();
  await applyAppServerPassword();
  const empty = adminSql();
  emptyStructure = await structureOf(empty);

  // BR4.3: over demo data written in the structure before U1.
  resetTo(BEFORE_U1);
  await applyAppServerPassword();
  await waitForAuth();
  admin = adminSql();
  appServer = appServerSql();
  const month = await currentMonth(admin);
  past = shiftMonth(month, -1);
  casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
  [ana, beto] = casa.members as [SplitMember, SplitMember];
  for (const member of casa.members) await giveConsent(appServer, casa, member);
  for (const [member, cents] of [
    [ana, 500_000],
    [beto, 300_000],
  ] as const) {
    await admin`insert into app.monthly_income (organizer_id, membership_id, month, amount_cents)
                values (${casa.organizerId}, ${member.membershipId}, ${past}, ${cents}),
                       (${casa.organizerId}, ${member.membershipId}, ${month}, ${cents})`;
  }
  const incomeCategory = randomUUID();
  await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
              values (${incomeCategory}, ${casa.organizerId}, 'Salário', 'income', true, 10)`;
  const series = randomUUID();
  await admin`insert into app.recurring_series (id, organizer_id, kind, amount_cents, category_id,
                                                day_of_month, start_month, last_materialized_month,
                                                author_membership_id)
              values (${series}, ${casa.organizerId}, 'income', 400_000, ${incomeCategory}, 5,
                      ${past}, ${month}, ${ana.membershipId})`;
  await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                           occurred_on, author_membership_id, recurring_series_id,
                                           occurrence_month)
              values (${casa.organizerId}, 'income', 400_000, ${incomeCategory}, ${`${past}-05`},
                      ${ana.membershipId}, ${series}, ${past}),
                     (${casa.organizerId}, 'income', 400_000, ${incomeCategory}, ${`${month}-05`},
                      ${ana.membershipId}, ${series}, ${month})`;
  await admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                           occurred_on, author_membership_id, idempotency_key)
              values (${casa.organizerId}, 'income', 12_345, ${incomeCategory}, ${`${past}-20`},
                      ${beto.membershipId}, ${randomUUID()})`;
  expenseIds = [
    await arrangeLegacyExpense(admin, casa, { month: past, amountCents: 10_000 }),
    await arrangeLegacyExpense(admin, casa, {
      month,
      amountCents: 2_500,
      splitMode: "individual",
      day: 1,
    }),
  ];
  const [snapshot] = await admin<{ id: string }[]>`
    insert into app.split_snapshot (organizer_id, month, split_total_cents, reason_membership_id,
                                    reason)
    values (${casa.organizerId}, ${shiftMonth(month, -2)}, 8_000, ${beto.membershipId},
            'consent-withdrawn')
    returning id`;
  await admin`insert into app.split_snapshot_share (snapshot_id, membership_id,
                                                    proportion_basis_points, share_cents)
              values (${snapshot!.id}, ${ana.membershipId}, 6250, 5_000),
                     (${snapshot!.id}, ${beto.membershipId}, 3750, 3_000)`;

  applyU1();
}, 600_000);

describe("over existing data (BR4.3, AC1.5.3, AC1.5.4)", () => {
  it("discards the incomes, the income series, categories and the consents", async () => {
    const [left] = await admin<
      { transactions: number; series: number; categories: number; settings: number }[]
    >`
      select (select count(*)::int from app.transaction where kind <> 'expense') as transactions,
             (select count(*)::int from app.recurring_series where kind <> 'expense') as series,
             (select count(*)::int from app.category where kind <> 'expense') as categories,
             (select count(*)::int from app.income_sharing_settings) as settings`;
    expect(left).toEqual({ transactions: 0, series: 0, categories: 0, settings: 0 });
    const [table] = await admin<{ found: string | null }[]>`
      select to_regclass('app.monthly_income')::text as found`;
    expect(table?.found).toBeNull();
  });

  it("keeps every expense and the frozen months", async () => {
    const expenses = await admin<{ id: string }[]>`
      select id from app.transaction where organizer_id = ${casa.organizerId} order by id`;
    expect(expenses.map((e) => e.id)).toEqual([...expenseIds].sort());
    const [frozen] = await admin<{ shares: number; total: string }[]>`
      select count(sh.*)::int as shares, max(s.split_total_cents)::text as total
      from app.split_snapshot s join app.split_snapshot_share sh on sh.snapshot_id = s.id
      where s.organizer_id = ${casa.organizerId}`;
    expect(frozen).toEqual({ shares: 2, total: "8000" });
  });

  it("the open months wait for the profile income and the consent", async () => {
    const answer = await asPerson(appServer, ana.person.id, async (tx) => {
      const [row] = await tx<{ split: { status: string } }[]>`
        select app.month_split(${casa.organizerId}::uuid, ${past}) as split`;
      return row!.split;
    });
    expect(answer.status).toBe("missing");
  });

  it("a shared organizer is deleted after the migration", async () => {
    await asPerson(appServer, ana.person.id, async (tx) => {
      await tx`select app.delete_organizer_income_split(${casa.organizerId}::uuid)`;
    });
    const [left] = await admin<{ snapshots: number }[]>`
      select count(*)::int as snapshots from app.split_snapshot
      where organizer_id = ${casa.organizerId}`;
    expect(left?.snapshots).toBe(0);
  });

  it("the database refuses an income transaction, series or category (AC1.5.2)", async () => {
    await expectDbError(
      admin`insert into app.category (organizer_id, name, kind, is_default, sort_order)
            values (${casa.organizerId}, 'Renda', 'income', false, 20)`,
      SQLSTATE.checkViolation,
    );
    const [category] = await admin<{ id: string }[]>`
      select id from app.category where organizer_id = ${casa.organizerId} limit 1`;
    await expectDbError(
      admin`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                         occurred_on, author_membership_id, idempotency_key)
            values (${casa.organizerId}, 'income', 1, ${category!.id}, current_date,
                    ${ana.membershipId}, ${randomUUID()})`,
      SQLSTATE.checkViolation,
    );
    await expectDbError(
      admin`insert into app.recurring_series (organizer_id, kind, amount_cents, category_id,
                                              day_of_month, start_month, last_materialized_month,
                                              author_membership_id)
            values (${casa.organizerId}, 'income', 1, ${category!.id}, 1, ${past}, ${past},
                    ${ana.membershipId})`,
      SQLSTATE.checkViolation,
    );
  });
});

describe("from an empty database (BR4.4)", () => {
  it("ends with the same structure as over existing data", async () => {
    expect(emptyStructure.length).toBeGreaterThan(100);
    expect(await structureOf(admin)).toEqual(emptyStructure);
  });
});
