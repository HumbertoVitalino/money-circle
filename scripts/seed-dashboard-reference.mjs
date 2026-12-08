#!/usr/bin/env node
// Seed of the fixed test account of homologação (intent 261206, U4; cicd-pipeline.md, job
// "semear" of deliver.yml): gives the account the history the Lighthouse of the panel measures
// (NFR1.40), the same shape as the reference volume (36 months, 3 shared organizers). Idempotent:
// a second run only fills what is missing.
//   - finds the fixed account by its email (E2E_TEST_EMAIL);
//   - keeps its starting wealth starting 36 months before the current month; when the stored start
//     is another one, the row is deleted and written again (only this row is written as the
//     database owner, because app.set_my_starting_wealth always starts in the current month);
//   - keeps one open income source of the account;
//   - keeps 3 shared organizers of fixed names with the account as the only member and the
//     product's default categories, without changing the account's current organizer;
//   - fills each organizer up to about 100 expenses a month, only on days before today, so no
//     seeded expense goes above the R$ 50,00 the delivery check records today.
// Organizers, the source and the expenses are written with the account's session (role
// `authenticated` and its `sub`), so the RLS and the triggers apply as in the product.
//
// It refuses to run without the homologação project reference (HOMOLOGACAO_PROJECT_REF) and a
// database URL of that project (SEED_DATABASE_URL, the pooler in session mode). It never prints
// the URL nor the password.
import postgres from "postgres";

const ORGANIZERS = ["Casa (referência)", "Viagem (referência)", "Trabalho (referência)"];
/** The product's default categories (src/categories/domain/default-categories.ts). */
const CATEGORIES = [
  "Alimentação",
  "Mercado",
  "Transporte",
  "Moradia",
  "Saúde",
  "Lazer",
  "Educação",
  "Contas",
  "Compras",
  "Outras",
];
const MONTHS = 36;
const PER_MONTH = 100;
const WEALTH_CENTS = 5_000_000;
const SOURCE_CENTS = 800_000;
const SOURCE_NAME = "Salário (referência)";

function fail(message) {
  console.error(`semear: ${message}`);
  process.exit(1);
}

const ref = process.env.HOMOLOGACAO_PROJECT_REF ?? "";
const databaseUrl = process.env.SEED_DATABASE_URL ?? "";
const email = (process.env.E2E_TEST_EMAIL ?? "").trim().toLowerCase();
if (!ref) fail("HOMOLOGACAO_PROJECT_REF ausente: a semente só roda em homologação.");
if (!databaseUrl) fail("SEED_DATABASE_URL ausente.");
if (!email) fail("E2E_TEST_EMAIL ausente.");
let user;
try {
  user = decodeURIComponent(new URL(databaseUrl).username);
} catch {
  fail("SEED_DATABASE_URL inválida.");
}
if (user !== `postgres.${ref}`) {
  fail("SEED_DATABASE_URL não é do projeto de homologação; nada foi gravado.");
}

/** "YYYY-MM" shifted by `count` months. */
function shiftMonth(month, count) {
  const [year, m] = month.split("-").map(Number);
  const index = year * 12 + (m - 1) + count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

function daysIn(month) {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m, 0)).getUTCDate();
}

const sql = postgres(databaseUrl, { max: 1, prepare: false, onnotice: () => {} });
const startedAt = Date.now();
try {
  const [person] = await sql`
    select person_id as id from app.user_profile
    where lower(email) = ${email} and activated_at is not null`;
  if (!person) fail("a conta de teste não existe ou não foi ativada; entre com ela uma vez.");
  const [{ month, today }] = await sql`
    select to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM') as month,
           to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') as today`;
  const start = shiftMonth(month, -(MONTHS - 1));

  // The starting wealth, as the table's owner (see the header).
  await sql.begin(async (tx) => {
    const [wealth] = await tx`
      select to_char(start_month, 'YYYY-MM') as start from app.starting_wealth
      where person_id = ${person.id}`;
    if (wealth?.start === start) return;
    if (wealth) await tx`delete from app.starting_wealth where person_id = ${person.id}`;
    await tx`insert into app.starting_wealth (person_id, amount_cents, start_month)
             values (${person.id}, ${WEALTH_CENTS}, ${`${start}-01`}::date)`;
    console.log(`semear: patrimônio com início em ${start}.`);
  });

  let inserted = 0;
  await sql.begin(async (tx) => {
    const claims = JSON.stringify({ sub: person.id, role: "authenticated" });
    await tx`select set_config('role', 'authenticated', true),
                    set_config('request.jwt.claims', ${claims}, true)`;

    // One open income source.
    const [open] = await tx`
      select count(*)::int as count from app.income_source
      where person_id = ${person.id} and end_month is null`;
    if (open.count === 0) {
      const [source] = await tx`
        insert into app.income_source (person_id, name, start_month)
        values (${person.id}, ${SOURCE_NAME}, ${`${start}-01`}::date) returning id`;
      await tx`insert into app.income_source_amount (source_id, from_month, amount_cents)
               values (${source.id}, ${`${start}-01`}::date, ${SOURCE_CENTS})`;
      console.log("semear: fonte de renda criada.");
    }

    for (const name of ORGANIZERS) {
      let [organizer] = await tx`
        select o.id as organizer_id, m.id as membership_id
        from app.organizer o
        join app.membership m on m.organizer_id = o.id
        where o.kind = 'shared' and o.name = ${name}
          and m.person_id = ${person.id} and m.status = 'active'`;
      if (!organizer) {
        const [created] = await tx`select app.create_shared_organizer(${name}) as id`;
        for (const [index, category] of CATEGORIES.entries()) {
          await tx`insert into app.category (organizer_id, name, kind, is_default, sort_order)
                   values (${created.id}, ${category}, 'expense', true, ${index})`;
        }
        // create_shared_organizer makes the new organizer the current one (last_used_at = now());
        // without a last use, the account's current organizer stays the one it was.
        [organizer] = await tx`
          update app.membership set last_used_at = null
          where organizer_id = ${created.id} and person_id = ${person.id}
          returning organizer_id, id as membership_id`;
        console.log(`semear: organizador "${name}" criado.`);
      }
      const categories = (
        await tx`select id from app.category
                 where organizer_id = ${organizer.organizer_id} and kind = 'expense'
                 order by sort_order`
      ).map((row) => row.id);
      if (categories.length === 0) fail(`o organizador "${name}" não tem categorias.`);
      const counts = new Map(
        (
          await tx`select to_char(occurred_on, 'YYYY-MM') as month, count(*)::int as count
                   from app.transaction where organizer_id = ${organizer.organizer_id}
                   group by 1`
        ).map((row) => [row.month, row.count]),
      );
      for (let offset = 0; offset < MONTHS; offset += 1) {
        const target = shiftMonth(start, offset);
        // Only days before today: in the current month, up to yesterday.
        const lastDay = target === month ? Number(today.slice(8, 10)) - 1 : daysIn(target);
        if (lastDay < 1) continue;
        const missing = PER_MONTH - (counts.get(target) ?? 0);
        if (missing <= 0) continue;
        const [year, m] = target.split("-").map(Number);
        const result = await tx`
          insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                       occurred_on, author_membership_id, idempotency_key,
                                       ownership)
          select ${organizer.organizer_id}, 'expense', 500 + (g * 7919) % 25000,
                 (${categories}::uuid[])[1 + g % ${categories.length}],
                 make_date(${year}, ${m}, 1 + g % ${lastDay}),
                 ${organizer.membership_id}, gen_random_uuid(),
                 case when g % 5 = 0 then 'author' else 'split' end
          from generate_series(1, ${missing}) as g`;
        inserted += result.count;
      }
    }
  });
  const seconds = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`semear: ${inserted} gastos acrescentados, em ${seconds} s.`);
} catch (error) {
  // Only the code and the message: never the connection string.
  console.error(`semear: falhou (${error?.code ?? "sem código"}): ${error?.message ?? error}`);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
