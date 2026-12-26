import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAppServerPassword } from "../../../scripts/local-env.mjs";
import { adminSql, appServerSql, type Sql } from "../support/db";
import { monthSplitsAs, shareInputsAs, setWealthAs } from "../support/balance";
import {
  arrangeExpense,
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  type SplitCasa,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";

// Intent 261206, U7 (NFR10.14): the migration only adds. The database goes back to the last U6
// migration, data is written as the previous delivery writes it, then U7 is applied: nothing that
// existed in the structure of `app` and `private` changes or goes away, except the bodies of the
// three functions U7 recreates with the same signatures (app.ensure_series_month,
// app.my_share_inputs and private.balance_on_transaction); every new line is of Benefits; and the
// balance inputs and the Divisão of every member are the same. The U1 to U6 integration suites
// run over this same migrated database (`npx vitest run --project integration`). This file resets
// the local database; it leaves it with every migration applied.
// `supabase migration up` applies every later migration too, so the lines that belong to the
// migrations after U7 are set aside: 20261213120000_admin_insights.sql (intent 261213) adds exactly
// the four functions of ADDED_BY_ADMIN_INSIGHTS, and 20261220182135_onboarding_first_steps.sql
// (intent 261220; FR1.2, FR5.4) adds only lines naming `usage_mode` or `first_steps` (two columns
// of app.user_profile, their check, two functions and the trigger that keeps the dismissal).
const U6 = "20261210114600";
const RECREATED = [
  "app.ensure_series_month(uuid,text)",
  "app.my_share_inputs(text,text)",
  "private.balance_on_transaction()",
];
const ADDED_BY_ADMIN_INSIGHTS = [
  "app.admin_overview()",
  "app.admin_series(integer)",
  "private.metric_counts(date,date)",
  "private.record_daily_metrics()",
];

function resetTo(version: string): void {
  execSync(`npx supabase db reset --no-seed --version ${version}`, { stdio: "pipe" });
}

function applyRest(): void {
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

async function structureOf(admin: Sql): Promise<string[]> {
  const rows = await admin<{ line: string }[]>`
    select 'column ' || table_name || '.' || column_name || ' ' || data_type || ' ' || is_nullable
             || ' ' || coalesce(column_default, '') as line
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
    select 'trigger ' || tgrelid::regclass || ' ' || tgname || ' ' || tgfoid::regprocedure
      from pg_trigger where not tgisinternal and tgrelid::regclass::text like 'app.%'
    union all
    select 'function ' || p.oid::regprocedure || ' ' || md5(p.prosrc) || ' '
             || coalesce(p.proacl::text, '')
      from pg_proc p where p.pronamespace in ('app'::regnamespace, 'private'::regnamespace)
    union all
    select 'grant ' || table_name || ' ' || grantee || ' ' || privilege_type
      from information_schema.role_table_grants where table_schema = 'app'
    order by 1`;
  return rows.map((r) => r.line);
}

const isFunctionOf = (signatures: string[], line: string) =>
  signatures.some((signature) => line.replaceAll(" ", "").startsWith(`function${signature}`));
const isRecreated = (line: string) => isFunctionOf(RECREATED, line);
const ADDED_BY_ONBOARDING = /usage_mode|first_steps/;
const isOfLaterUnits = (line: string) =>
  isFunctionOf(ADDED_BY_ADMIN_INSIGHTS, line) || ADDED_BY_ONBOARDING.test(line);

let admin: Sql;
let appServer: Sql;
let casa: SplitCasa;
let month: string;
let from: string;
let structureBefore: string[];
let structureAfter: string[];
let inputsBefore: unknown[];

async function balanceInputs(): Promise<unknown[]> {
  const all: unknown[] = [];
  for (const member of casa.members) {
    all.push(await shareInputsAs(appServer, member.person.id, from, month));
    all.push(await monthSplitsAs(appServer, member.person.id, from, month));
  }
  return all;
}

beforeAll(async () => {
  resetTo(U6);
  try {
    await applyAppServerPassword();
    await waitForAuth();
    admin = adminSql();
    appServer = appServerSql();
    month = await currentMonth(admin);
    from = shiftMonth(month, -3);
    casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana"]);
    await backdateOrganizer(admin, casa.organizerId, from);
    await arrangeIncomes(appServer, casa, from, [300_000, 200_000]);
    await arrangeExpense(admin, casa, { month: shiftMonth(month, -1), amountCents: 90_000 });
    for (const member of casa.members) await setWealthAs(appServer, member.person.id, 50_000);
    structureBefore = await structureOf(admin);
    inputsBefore = await balanceInputs();
    applyRest();
  } finally {
    // Applies U7 if the arrangement failed before it; a no-op otherwise.
    applyRest();
    await applyAppServerPassword();
  }
  structureAfter = await structureOf(admin);
}, 900_000);

describe("over the data of U6 (NFR10.14)", () => {
  it("nothing of the structure that existed changes or goes away, but the three recreated bodies", () => {
    const after = new Set(structureAfter);
    expect(structureBefore.filter((line) => !after.has(line) && !isRecreated(line))).toEqual([]);
  });

  it("the three recreated functions keep their signatures", () => {
    for (const signature of RECREATED) {
      expect(
        structureAfter.some((line) => isRecreated(line) && line.includes(signature.split("(")[0]!)),
      ).toBe(true);
    }
  });

  it("everything new belongs to Benefits", () => {
    const before = new Set(structureBefore);
    const added = structureAfter.filter(
      (line) => !before.has(line) && !isRecreated(line) && !isOfLaterUnits(line),
    );
    expect(added.length).toBeGreaterThan(0);
    expect(added.filter((line) => !/benefit/.test(line))).toEqual([]);
  });

  it("the balance inputs and the Divisão of every member are the same", async () => {
    expect(await balanceInputs()).toEqual(inputsBefore);
  });

  it("the existing expenses have no mark", async () => {
    const [row] = await admin<{ n: number }[]>`
      select count(*)::int as n from app.transaction
      where organizer_id = ${casa.organizerId} and paid_with_benefit_id is not null`;
    expect(row!.n).toBe(0);
  });
});
