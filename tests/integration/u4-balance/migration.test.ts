import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAppServerPassword } from "../../../scripts/local-env.mjs";
import { adminSql, appServerSql, type Sql } from "../support/db";
import {
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  frozenMonthsOf,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { currentMonth, shiftMonth } from "../support/ledger";
import { endFreezeAndRefuse, recordAs } from "../support/ownership";

// Intent 261206, U4 (NFR10.8; Q1): the migration only adds. The database goes back to the U3
// migration, exits and profiles are written as the previous delivery writes them, and only then
// U4 is applied: nothing that existed changes, the exits before U4 are not linked (Q1), and the
// exit of U1 to U3 (end, freeze, refusal) keeps answering the same, now with the exit row. The
// migration is also applied on an empty database and both end with the same structure. This file
// resets the local database twice; it leaves it with every migration applied.
const U3 = "20261207125423";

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
    select 'trigger ' || tgrelid::regclass || ' ' || tgname || ' ' || tgfoid::regprocedure
      from pg_trigger where not tgisinternal and tgrelid::regclass::text like 'app.%'
    union all
    select 'function ' || p.oid::regprocedure || ' ' || md5(p.prosrc) || ' '
             || coalesce(p.proacl::text, '')
      from pg_proc p where p.pronamespace in ('app'::regnamespace, 'private'::regnamespace)
    order by 1`;
  return rows.map((r) => r.line);
}

let emptyStructure: string[];
let admin: Sql;
let appServer: Sql;
let casa: SplitCasa;
let rafa: SplitMember;
let ana: SplitMember;
let beto: SplitMember;
let month: string;
let past: string;
let before: { memberships: number; profiles: number; expenses: number };

async function countsOf(db: Sql) {
  const [row] = await db<{ memberships: number; profiles: number; expenses: number }[]>`
    select (select count(*) from app.membership)::int as memberships,
           (select count(*) from app.user_profile)::int as profiles,
           (select count(*) from app.transaction)::int as expenses`;
  return row!;
}

beforeAll(async () => {
  resetTo(U3);
  applyRest();
  await applyAppServerPassword();
  emptyStructure = await structureOf(adminSql());

  resetTo(U3);
  try {
    await applyAppServerPassword();
    await waitForAuth();
    admin = adminSql();
    appServer = appServerSql();
    month = await currentMonth(admin);
    past = shiftMonth(month, -1);
    casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana", "Beto"]);
    [rafa, ana, beto] = casa.members as [SplitMember, SplitMember, SplitMember];
    await backdateOrganizer(admin, casa.organizerId, past);
    await arrangeIncomes(appServer, casa, past, [300_000, 200_000, 100_000]);
    await recordAs(appServer, admin, casa, rafa, { occurredOn: `${past}-10` });
    // An exit of the previous delivery: no exit row will be written for it (Q1).
    await endFreezeAndRefuse(appServer, rafa, beto, "removed");
    before = await countsOf(admin);
  } finally {
    applyRest();
    await applyAppServerPassword();
  }
}, 600_000);

describe("over the data of U3 (NFR10.8)", () => {
  it("nothing that existed changes", async () => {
    expect(await countsOf(admin)).toEqual(before);
    const [row] = await admin<{ marks: number }[]>`
      select count(*)::int as marks from app.user_profile where welcome_deferred_at is not null`;
    expect(row!.marks).toBe(0);
  });

  it("the exits before U4 are not linked (Q1)", async () => {
    const [row] = await admin<{ count: number }[]>`
      select count(*)::int as count from app.membership_exit`;
    expect(row!.count).toBe(0);
  });

  it("the exit of U1 to U3 answers the same and now writes the exit row", async () => {
    const pending = await recordAs(appServer, admin, casa, rafa, {
      ownership: "member",
      owner: ana.membershipId,
    });
    expect(await endFreezeAndRefuse(appServer, rafa, ana, "removed")).toBe(1);
    const [status] = await admin<{ status: string }[]>`
      select confirmation_status as status from app.transaction where id = ${pending}`;
    expect(status!.status).toBe("refused");
    expect((await frozenMonthsOf(admin, casa.organizerId)).map((f) => f.month)).toContain(past);
    const [exit] = await admin<{ person: string }[]>`
      select person_id as person from app.membership_exit where membership_id = ${ana.membershipId}`;
    expect(exit!.person).toBe(ana.person.id);
  });
});

describe("from an empty database", () => {
  it("ends with the same structure as over the data of U3", async () => {
    expect(emptyStructure.join("\n")).toContain("membership_exit_person_idx");
    expect(await structureOf(admin)).toEqual(emptyStructure);
  });
});
