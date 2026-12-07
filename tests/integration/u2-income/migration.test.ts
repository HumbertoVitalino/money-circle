import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAppServerPassword } from "../../../scripts/local-env.mjs";
import { adminSql, appServerSql, type Sql } from "../support/db";
import {
  addSource,
  arrangeIncomes,
  arrangeLegacyExpense,
  arrangeSplitCasa,
  backdateOrganizer,
  endAndFreeze,
  monthSplitAs,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// Intent 261206, U2 (NFR10.4; R-02 of the NFR design): the migration of the adjustments and the
// one-off incomes only adds. The database goes back to the U1 migration, U1 data is written in that
// structure (sources, amounts, consents, expenses and a frozen month), and only then U2 is applied:
// everything stays and the split answers the same. It is also applied on an empty database and
// both end with the same structure. Every source has an amount in its start month (the `0` of the
// coalesce in app.person_month_incomes is only a guard). This file resets the local database
// twice; it leaves it with every migration applied, as the global setup does.
const U1 = "20261206151733";

function resetTo(version: string): void {
  execSync(`npx supabase db reset --no-seed --version ${version}`, { stdio: "pipe" });
}

function applyU2(): void {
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

/** The structure of the `app` schema: columns, constraints, indexes, policies and functions. */
async function structureOf(admin: Sql): Promise<string[]> {
  const rows = await admin<{ line: string }[]>`
    select 'column ' || table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable
             as line
      from information_schema.columns where table_schema = 'app'
    union all
    select 'constraint ' || conrelid::regclass || ' ' || conname || ' ' || pg_get_constraintdef(oid)
      from pg_constraint where connamespace = 'app'::regnamespace
    union all
    select 'index ' || indexname || ' ' || indexdef from pg_indexes where schemaname = 'app'
    union all
    select 'policy ' || tablename || ' ' || policyname || ' ' || coalesce(qual, '') || ' '
             || coalesce(with_check, '')
      from pg_policies where schemaname = 'app'
    union all
    select 'function ' || p.oid::regprocedure || ' ' || md5(p.prosrc) || ' '
             || coalesce(p.proacl::text, '')
      from pg_proc p where p.pronamespace in ('app'::regnamespace, 'private'::regnamespace)
    order by 1`;
  return rows.map((r) => r.line);
}

/** Every row a person keeps across the migration, read by the migration owner. */
async function u1DataOf(admin: Sql, organizerId: string) {
  return admin<{ line: string }[]>`
    select 'source ' || s.id || ' ' || s.name || ' ' || s.start_month || ' '
             || coalesce(s.end_month::text, '-') as line
      from app.income_source s
      join app.membership m on m.person_id = s.person_id and m.organizer_id = ${organizerId}
    union all
    select 'amount ' || a.source_id || ' ' || a.from_month || ' ' || a.amount_cents
      from app.income_source_amount a
      join app.income_source s on s.id = a.source_id
      join app.membership m on m.person_id = s.person_id and m.organizer_id = ${organizerId}
    union all
    select 'consent ' || membership_id || ' ' || visibility || ' ' || consent_accepted_at
      from app.income_sharing_settings where organizer_id = ${organizerId}
    union all
    select 'expense ' || id || ' ' || amount_cents || ' ' || split_mode
      from app.transaction where organizer_id = ${organizerId}
    union all
    select 'share ' || s.month || ' ' || sh.membership_id || ' ' || sh.proportion_basis_points
             || ' ' || sh.share_cents
      from app.split_snapshot s join app.split_snapshot_share sh on sh.snapshot_id = s.id
      where s.organizer_id = ${organizerId}
    order by 1`;
}

let emptyStructure: string[];
let admin: Sql;
let appServer: Sql;
let casa: SplitCasa;
let ana: SplitMember;
let month: string;
let before: { line: string }[];
let splitBefore: Record<string, unknown>;
let frozenBefore: Record<string, unknown>;

beforeAll(async () => {
  // From an empty database.
  resetTo(U1);
  applyU2();
  await applyAppServerPassword();
  emptyStructure = await structureOf(adminSql());

  // Over data written in the structure of U1. Whatever happens, the database ends with every
  // migration applied, so the other files are not affected.
  resetTo(U1);
  try {
    await applyAppServerPassword();
    await waitForAuth();
    admin = adminSql();
    appServer = appServerSql();
    month = await currentMonth(admin);
    const past = shiftMonth(month, -1);
    casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio"]);
    [ana] = casa.members as [SplitMember];
    const caio = casa.members[2]!;
    await backdateOrganizer(admin, casa.organizerId, past);
    await arrangeIncomes(appServer, casa, past, [600_000, 300_000, 100_000]);
    await addSource(appServer, ana, {
      startMonth: shiftMonth(month, -3),
      endMonth: past,
      amountCents: 50_000,
      name: "Bico",
    });
    // Only the closed month has a split expense: it freezes, and the open month stays open.
    await arrangeLegacyExpense(admin, casa, { month: past, amountCents: 10_000 });
    await arrangeLegacyExpense(admin, casa, {
      month,
      amountCents: 7_000,
      splitMode: "individual",
      day: 1,
    });
    expect(await endAndFreeze(appServer, caio, caio)).toBe(1);
    before = await u1DataOf(admin, casa.organizerId);
    splitBefore = await monthSplitAs(appServer, ana, casa.organizerId, month);
    frozenBefore = await monthSplitAs(appServer, ana, casa.organizerId, past);
  } finally {
    applyU2();
    await applyAppServerPassword();
  }
}, 600_000);

describe("over the data of U1 (NFR10.4)", () => {
  it("keeps every source, amount, consent, expense and frozen share", async () => {
    expect(before.length).toBeGreaterThan(8);
    expect(await u1DataOf(admin, casa.organizerId)).toEqual(before);
  });

  it("the open and the frozen month answer the same", async () => {
    expect(await monthSplitAs(appServer, ana, casa.organizerId, month)).toEqual(splitBefore);
    expect(await monthSplitAs(appServer, ana, casa.organizerId, shiftMonth(month, -1))).toEqual(
      frozenBefore,
    );
  });

  it("creates the two tables empty", async () => {
    const [row] = await admin<{ adjustments: number; oneOffs: number }[]>`
      select (select count(*)::int from app.income_source_adjustment) as adjustments,
             (select count(*)::int from app.income_one_off) as "oneOffs"`;
    expect(row).toEqual({ adjustments: 0, oneOffs: 0 });
  });

  it("every source has an amount in its start month (R-02)", async () => {
    const [row] = await admin<{ without: number }[]>`
      select count(*)::int as without from app.income_source s
      where not exists (
        select 1 from app.income_source_amount a
        where a.source_id = s.id and a.from_month = s.start_month
      )`;
    expect(row?.without).toBe(0);
  });
});

describe("from an empty database", () => {
  it("ends with the same structure as over the data of U1", async () => {
    expect(emptyStructure.join("\n")).toContain("income_source_adjustment");
    expect(await structureOf(admin)).toEqual(emptyStructure);
  });
});
