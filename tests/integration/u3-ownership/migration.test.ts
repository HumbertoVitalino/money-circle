import { execSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAppServerPassword } from "../../../scripts/local-env.mjs";
import { adminSql, appServerSql, asPerson, type Sql } from "../support/db";
import {
  arrangeIncomes,
  arrangeSplitCasa,
  monthSplitAs,
  type SplitCasa,
  type SplitMember,
} from "../support/income-split";
import { arrangeCard, currentMonth } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// Intent 261206, U3 (BR8.2, BR8.4; NFR10.6): the migration converts what exists without losing
// anything. The database goes back to the U2 migration, data is written as the previous delivery
// writes it (split_mode "split" and "individual", Pessoal, a series and a purchase with its
// installments), and only then U3 is applied: split becomes split, individual becomes author,
// Pessoal stays empty. Afterwards the previous code writes only split_mode and the Divisão stays
// right. The migration is also applied on an empty database and both end with the same
// structure. This file resets the local database twice; it leaves it with every migration
// applied, as the global setup does.
const U2 = "20261207042226";

function resetTo(version: string): void {
  execSync(`npx supabase db reset --no-seed --version ${version}`, { stdio: "pipe" });
}

function applyU3(): void {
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

/** The structure of the `app` and `private` schemas: columns, constraints, indexes, functions. */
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
let ana: SplitMember;
let solo: NamedPerson;
let month: string;
const ids = {
  split: randomUUID(),
  individual: randomUUID(),
  personal: "",
  series: randomUUID(),
  purchase: randomUUID(),
};

/** An expense written as the previous delivery writes it (split_mode, no ownership). */
function previousCodeExpense(id: string, splitMode: "split" | "individual", amountCents: number) {
  return asPerson(
    appServer,
    ana.person.id,
    (tx) => tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                             occurred_on, author_membership_id, idempotency_key,
                                             split_mode)
               values (${id}, ${casa.organizerId}, 'expense', ${amountCents}, ${casa.categoryId},
                       ${`${month}-10`}, ${ana.membershipId}, ${randomUUID()}, ${splitMode})`,
  );
}

beforeAll(async () => {
  // From an empty database.
  resetTo(U2);
  applyU3();
  await applyAppServerPassword();
  emptyStructure = await structureOf(adminSql());

  // Over data written in the structure of U2.
  resetTo(U2);
  try {
    await applyAppServerPassword();
    await waitForAuth();
    admin = adminSql();
    appServer = appServerSql();
    month = await currentMonth(admin);
    casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto"]);
    [ana] = casa.members as [SplitMember];
    await arrangeIncomes(appServer, casa, month, [600_000, 400_000]);
    await previousCodeExpense(ids.split, "split", 10_000);
    await previousCodeExpense(ids.individual, "individual", 7_000);
    solo = await arrangeNamedPerson(appServer, admin, "solo", "Solo");
    ids.personal = solo.space.transactionId;
    await admin`insert into app.recurring_series (id, organizer_id, kind, amount_cents, category_id,
                                                  day_of_month, start_month,
                                                  last_materialized_month, author_membership_id,
                                                  split_mode)
                values (${ids.series}, ${casa.organizerId}, 'expense', 20_000, ${casa.categoryId},
                        10, ${month}, ${month}, ${ana.membershipId}, 'individual')`;
    const cardId = await arrangeCard(appServer, ana.person, { closingDay: 28 });
    await asPerson(appServer, ana.person.id, async (tx) => {
      await tx`insert into app.installment_purchase (id, organizer_id, total_amount_cents,
                                                     installment_count, card_id, purchased_on,
                                                     first_installment_month, category_id,
                                                     author_membership_id, closing_day_used,
                                                     idempotency_key, split_mode)
               values (${ids.purchase}, ${casa.organizerId}, 9_000, 3, ${cardId},
                       ${`${month}-05`}, ${month}, ${casa.categoryId}, ${ana.membershipId}, 28,
                       ${randomUUID()}, 'split')`;
      await tx`select app.write_installments(${ids.purchase}::uuid)`;
    });
  } finally {
    applyU3();
    await applyAppServerPassword();
  }
}, 600_000);

async function rowOf(table: string, id: string) {
  const [row] = await admin<
    { ownership: string | null; status: string | null; revision: number }[]
  >`
    select ownership, confirmation_status as status, confirmation_revision as revision
    from ${admin(`app.${table}`)} where id = ${id}`;
  return row;
}

describe("over the data of U2 (BR8.2, NFR10.6)", () => {
  it("split becomes split, individual becomes author, Pessoal stays empty", async () => {
    expect(await rowOf("transaction", ids.split)).toEqual({
      ownership: "split",
      status: null,
      revision: 0,
    });
    expect(await rowOf("transaction", ids.individual)).toMatchObject({ ownership: "author" });
    expect(await rowOf("transaction", ids.personal)).toMatchObject({ ownership: null });
  });

  it("the series, the purchase and its installments are converted too", async () => {
    expect(await rowOf("recurring_series", ids.series)).toMatchObject({ ownership: "author" });
    expect(await rowOf("installment_purchase", ids.purchase)).toMatchObject({
      ownership: "split",
    });
    const installments = await admin<{ ownership: string }[]>`
      select ownership from app.transaction where installment_purchase_id = ${ids.purchase}`;
    expect(installments.map((r) => r.ownership)).toEqual(["split", "split", "split"]);
  });

  it("nothing is lost: every expense keeps its amount", async () => {
    const [row] = await admin<{ total: number; count: number }[]>`
      select sum(amount_cents)::int as total, count(*)::int as count
      from app.transaction where organizer_id = ${casa.organizerId}`;
    expect(row).toEqual({ total: 10_000 + 7_000 + 9_000, count: 5 });
  });

  it("afterwards, the previous code writes only split_mode and the Divisão stays right (BR8.4)", async () => {
    const later = randomUUID();
    await previousCodeExpense(later, "individual", 5_000);
    expect(await rowOf("transaction", later)).toMatchObject({ ownership: "author" });
    await asPerson(
      appServer,
      ana.person.id,
      (tx) => tx`update app.transaction set split_mode = 'split' where id = ${later}`,
    );
    expect(await rowOf("transaction", later)).toMatchObject({ ownership: "split" });
    const answer = await monthSplitAs(appServer, ana, casa.organizerId, month);
    // 10.000 + the three installments that fall in the month (3.000) + 5.000.
    const [installment] = await admin<{ cents: number }[]>`
      select coalesce(sum(amount_cents), 0)::int as cents from app.transaction
      where installment_purchase_id = ${ids.purchase} and to_char(occurred_on, 'YYYY-MM') = ${month}`;
    expect(answer.splitTotalCents).toBe(10_000 + installment!.cents + 5_000);
  });
});

describe("from an empty database", () => {
  it("ends with the same structure as over the data of U2", async () => {
    expect(emptyStructure.join("\n")).toContain("transaction_ownership_guard");
    expect(await structureOf(admin)).toEqual(emptyStructure);
  });
});
