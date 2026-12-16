import { execSync } from "node:child_process";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAppServerPassword } from "../../../scripts/local-env.mjs";
import { adminSql, appServerSql, type Sql } from "../support/db";
import { arrangeBalanceVolume } from "../support/balance-volume";
import { monthSplitsAs, shareInputsAs } from "../support/balance";
import {
  arrangeIncomes,
  arrangeSplitCasa,
  backdateOrganizer,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { arrangeCard, arrangePurchase, currentMonth, shiftMonth } from "../support/ledger";
import { endFreezeAndRefuse, recordAs } from "../support/ownership";

// Intent 261206, U5 (NFR3.41, NFR10.10; R-06): the migration only adds and changes no value that
// existed. The database goes back to the last U4 migration; installment purchases on cards, plain
// expenses, incomes and the U4 reference volume are written as the previous delivery writes them;
// then U5 is applied, timed against the 30 s ceiling. The balance inputs, the Divisão and the
// month totals are the same before and after, and each installment gets the invoice month of its
// own date. The migration is also applied on an empty database and both end with the same
// structure. This file resets the local database twice; it leaves it with every migration applied.
const U4 = "20261208220000";
const CEILING_MS = 30_000;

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
    order by 1`;
  return rows.map((r) => r.line);
}

/** Every expense total by organizer and month of the date (before U5 there is no other month). */
async function monthTotals(db: Sql) {
  return db<{ organizer_id: string; month: string; total: string }[]>`
    select organizer_id, to_char(occurred_on, 'YYYY-MM') as month, sum(amount_cents)::text as total
    from app.transaction group by 1, 2 order by 1, 2`;
}

let emptyStructure: string[];
let admin: Sql;
let appServer: Sql;
let casa: SplitCasa;
let people: SplitMember[];
let month: string;
let from: string;
let migrationMs: number;
let before: {
  totals: Awaited<ReturnType<typeof monthTotals>>;
  inputs: unknown[];
  splits: unknown[];
};

async function balanceInputs() {
  const inputs: unknown[] = [];
  const splits: unknown[] = [];
  for (const member of people) {
    inputs.push(await shareInputsAs(appServer, member.person.id, from, month));
    splits.push(await monthSplitsAs(appServer, member.person.id, from, month));
  }
  return { inputs, splits };
}

beforeAll(async () => {
  resetTo(U4);
  applyRest();
  await applyAppServerPassword();
  emptyStructure = await structureOf(adminSql());

  resetTo(U4);
  try {
    await applyAppServerPassword();
    await waitForAuth();
    admin = adminSql();
    appServer = appServerSql();
    month = await currentMonth(admin);
    from = shiftMonth(month, -4);
    casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana", "Beto"]);
    people = casa.members;
    const [rafa, ana] = people as [SplitMember, SplitMember];
    await backdateOrganizer(admin, casa.organizerId, from);
    await arrangeIncomes(appServer, casa, from, [300_000, 200_000, 100_000]);
    // Purchases in installments on cards, as U4 writes them (the kept closing day sent).
    for (const [author, closingDay, day] of [
      [rafa, 25, 28],
      [ana, 5, 3],
      [rafa, 31, 31],
    ] as const) {
      const cardId = await arrangeCard(appServer, author.person, { closingDay });
      const purchasedOn = `${shiftMonth(month, -3)}-${String(day === 31 ? 30 : day).padStart(2, "0")}`;
      await arrangePurchase(appServer, author.person, {
        organizerId: casa.organizerId,
        authorMembershipId: author.membershipId,
        categoryId: casa.categoryId,
        cardId,
        closingDay,
        totalAmountCents: 100_003,
        installmentCount: 6,
        purchasedOn,
      });
    }
    await recordAs(appServer, admin, casa, ana, { occurredOn: `${shiftMonth(month, -2)}-26` });
    // The U4 reference volume, so the migration is timed over it (R-06).
    await arrangeBalanceVolume(admin, rafa.person);
    before = { totals: await monthTotals(admin), ...(await balanceInputs()) };
    const started = performance.now();
    applyRest();
    migrationMs = performance.now() - started;
  } finally {
    // Applies U5 if the arrangement failed before it; a no-op otherwise.
    applyRest();
    await applyAppServerPassword();
  }
  // The CI report reads this line (R-06).
  console.info(`[u5-migration] applied over the reference volume in ${Math.round(migrationMs)} ms`);
}, 900_000);

describe("over the data of U4 (NFR3.41, NFR10.10)", () => {
  it("R-06: the migration ends within 30 s over the reference volume", () => {
    expect(migrationMs).toBeLessThanOrEqual(CEILING_MS);
  });

  it("no expense changes amount, date or organizer, and the month totals are the same", async () => {
    expect(await monthTotals(admin)).toEqual(before.totals);
  });

  it("each installment gets its purchase's card and the invoice month of its own date", async () => {
    const rows = await admin<{ wrong: number; installments: number }[]>`
      select count(*) filter (
               where t.card_id is distinct from p.card_id
                  or t.closing_day_used is distinct from p.closing_day_used
                  or t.invoice_month is distinct from to_char(t.occurred_on, 'YYYY-MM')
             )::int as wrong,
             count(*)::int as installments
      from app.transaction t
      join app.installment_purchase p on p.id = t.installment_purchase_id`;
    expect(rows[0]!.installments).toBeGreaterThan(0);
    expect(rows[0]!.wrong).toBe(0);
  });

  it("every expense counts in the month of its date; none without a counting month", async () => {
    const [row] = await admin<{ wrong: number }[]>`
      select count(*)::int as wrong from app.transaction
      where counting_month is distinct from date_trunc('month', occurred_on)::date`;
    expect(row!.wrong).toBe(0);
  });

  it("the balance inputs and the Divisão of every member are the same", async () => {
    expect(await balanceInputs()).toEqual({ inputs: before.inputs, splits: before.splits });
  });

  it("the code of the previous delivery still writes an expense and a purchase", async () => {
    const [rafa] = people as [SplitMember];
    const id = await recordAs(appServer, admin, casa, rafa, { occurredOn: `${month}-02` });
    const [row] = await admin<{ counting: string; card: string | null }[]>`
      select to_char(counting_month, 'YYYY-MM') as counting, card_id as card
      from app.transaction where id = ${id}`;
    expect(row).toEqual({ counting: month, card: null });
    const cardId = await arrangeCard(appServer, rafa.person, { closingDay: 10 });
    const purchase = await arrangePurchase(appServer, rafa.person, {
      organizerId: casa.organizerId,
      authorMembershipId: rafa.membershipId,
      categoryId: casa.categoryId,
      cardId,
      closingDay: 10,
      totalAmountCents: 3_000,
      installmentCount: 3,
      purchasedOn: `${month}-01`,
    });
    const [count] = await admin<{ n: number }[]>`
      select count(*)::int as n from app.transaction
      where installment_purchase_id = ${purchase} and card_id = ${cardId}`;
    expect(count!.n).toBe(3);
  });

  it("the exit of U1 to U4 answers the same over the migrated database", async () => {
    const [rafa, , beto] = people as [SplitMember, SplitMember, SplitMember];
    const pending = await recordAs(appServer, admin, casa, rafa, {
      ownership: "member",
      owner: beto.membershipId,
    });
    expect(await endFreezeAndRefuse(appServer, rafa, beto, "removed")).toBe(1);
    const [status] = await admin<{ status: string }[]>`
      select confirmation_status as status from app.transaction where id = ${pending}`;
    expect(status!.status).toBe("refused");
    const [exit] = await admin<{ n: number }[]>`
      select count(*)::int as n from app.membership_exit where membership_id = ${beto.membershipId}`;
    expect(exit!.n).toBe(1);
  });

  it("applied on data and on an empty database, the structure is the same", async () => {
    expect(await structureOf(admin)).toEqual(emptyStructure);
  });
});
