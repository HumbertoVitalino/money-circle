#!/usr/bin/env node
// "painel e fatura (Lighthouse)" of `npm run verify` (intent 261206, U4: NFR1.40 (2); U5:
// NFR1.52 (2); cicd-pipeline.md): the LCP of the panel and of the invoice of the reference card,
// for its owner and its guest, on the local stack only.
//   1. creates a confirmed local account and loads the reference volume for it with the same SQL
//      generators as the performance tests (tests/integration/u4-balance/reference-volume.sql: 36
//      months, 3 shared organizers of 10 members with 10.000 expenses each, her Pessoal, her
//      income and her starting wealth, and 1.000 organizers of other people; then
//      tests/integration/u5-cards/reference-volume.sql: the reference card, closing day 25,
//      shared with "Membro 1", 300 purchases an invoice, and 50 purchases a month on each of the
//      1.000 background cards). "Membro 1" gets a local password, so she can sign in as the guest;
//   2. starts `next start` on port 3100 over the build the end-to-end stage made;
//   3. signs in each account through the app's own screen with the local authentication
//      (Chromium of Playwright), accepting "Antes de começar" on the first access, and keeps the
//      session cookies in memory;
//   4. runs Lighthouse (@lhci/cli@0.16.1, the same pinned version as deliver.yml), mobile with
//      simulated 4G, performance only, 3 runs a page: /painel and the invoice of the current
//      month as the owner, then the invoice as the guest;
//   5. checks with scripts/lighthouse-landed.mjs that each run measured the page asked (never a
//      return to /entrar, the same `mes`), and fails when a median LCP is above 3.000 ms; always
//      stops the server.
// The lhci configuration (with the cookie of this throw-away local account) is written to
// .lighthouseci/, which is git- and prettier-ignored, and deleted right after the runs; the
// reports kept there are stripped of the cookie. Only the local keys of
// `npm run db:start` are used. The database is recreated from scratch by the next integration run.
import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import postgres from "postgres";
import { chromium } from "@playwright/test";
import { landedRuns, scrubReports } from "./lighthouse-landed.mjs";
import { applyAppServerPassword, loadLocalEnv } from "./local-env.mjs";

const PORT = 3100;
const ORIGIN = `http://localhost:${PORT}`;
const LHCI = "@lhci/cli@0.16.1";
const LCP_LIMIT_MS = 3_000;
const RUNS = 3;
const OUT_DIR = resolve(".lighthouseci");
const CONFIG = join(OUT_DIR, "lighthouserc.json");
const GENERATOR = resolve("tests/integration/u4-balance/reference-volume.sql");
const CARDS_GENERATOR = resolve("tests/integration/u5-cards/reference-volume.sql");
const SIZE = { months: 36, expenses: 10_000, personal: 1_000, background: 1_000 };
const CARDS_SIZE = { cardPurchases: 300, backgroundPurchases: 50 };

function required(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} ausente. Rode \`npm run db:start\`.`);
  return value;
}

function local(url) {
  const { hostname } = new URL(url);
  if (hostname !== "localhost" && hostname !== "127.0.0.1") {
    throw new Error(`recusado: ${hostname} não é o Supabase local.`);
  }
  return url;
}

/** A confirmed account made by the local admin API. */
async function createAccount() {
  const supabaseUrl = local(required("SUPABASE_URL"));
  const secret = required("LOCAL_SECRET_KEY");
  const account = {
    email: `lighthouse-${randomUUID()}@teste.local`,
    password: `Senha${randomUUID().slice(0, 8)}9`,
  };
  const response = await fetch(`${supabaseUrl}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: secret,
      authorization: `Bearer ${secret}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      email: account.email,
      password: account.password,
      email_confirm: true,
      user_metadata: { display_name: "Pessoa de Referência" },
    }),
  });
  if (!response.ok) throw new Error(`criar a conta local falhou: HTTP ${response.status}`);
  const user = await response.json();
  return { ...account, id: user.id };
}

/**
 * Loads the reference volumes of U4 and U5 for the person, gives the guest of the reference card
 * a local password, and answers the guest's account, the card and the current month.
 */
async function loadVolume(personId) {
  const sql = postgres(local(required("LOCAL_DB_ADMIN_URL")), {
    max: 1,
    prepare: false,
    onnotice: () => {},
  });
  try {
    const [{ month }] = await sql`
      select to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM') as month`;
    const tag = `lhvol-${randomUUID().slice(0, 8)}`;
    const run = async (file, settings) => {
      const generator = readFileSync(file, "utf8");
      await sql.begin(async (tx) => {
        // Intent 261206, U5 (NFR2.34 (3)): installment rows pass only with this mark.
        await tx`select set_config('app.installments_write', 'on', true)`;
        for (const [key, value] of Object.entries(settings)) {
          await tx`select set_config(${key}, ${value}, true)`;
        }
        await tx.unsafe(generator);
      });
    };
    const common = {
      "reference.person_id": personId,
      "reference.tag": tag,
      "reference.month": month,
      "reference.months": String(SIZE.months),
    };
    await run(GENERATOR, {
      ...common,
      "reference.expenses": String(SIZE.expenses),
      "reference.personal": String(SIZE.personal),
      "reference.background": String(SIZE.background),
    });
    await run(CARDS_GENERATOR, {
      ...common,
      "reference.card_purchases": String(CARDS_SIZE.cardPurchases),
      "reference.background_purchases": String(CARDS_SIZE.backgroundPurchases),
    });
    // The guest ("Membro 1") signs in with a local password of this run only. The generator makes
    // her a bare auth.users row (id, aud, role, email), which the local Auth refuses to sign in
    // ("Invalid login credentials"): she also needs the default instance and the token columns
    // as empty text, as the admin API writes them.
    const guest = {
      email: `${tag}-membro-1@teste.local`,
      password: `Senha${randomUUID().slice(0, 8)}9`,
    };
    const [signable] = await sql`
      update auth.users
      set encrypted_password = extensions.crypt(${guest.password}, extensions.gen_salt('bf')),
          email_confirmed_at = now(),
          instance_id = '00000000-0000-0000-0000-000000000000',
          confirmation_token = coalesce(confirmation_token, ''),
          recovery_token = coalesce(recovery_token, ''),
          email_change_token_new = coalesce(email_change_token_new, ''),
          email_change_token_current = coalesce(email_change_token_current, ''),
          email_change = coalesce(email_change, ''),
          phone_change = coalesce(phone_change, ''),
          phone_change_token = coalesce(phone_change_token, ''),
          reauthentication_token = coalesce(reauthentication_token, '')
      where email = ${guest.email}
      returning id`;
    if (!signable) throw new Error(`a convidada ${guest.email} não foi gravada.`);
    const [card] = await sql`
      select id from app.card where person_id = ${personId} and name = 'Cartão (referência)'`;
    if (!card) throw new Error("o cartão de referência não foi gravado.");
    // Fresh statistics, as after the nightly autovacuum of a real database.
    await sql.unsafe(
      "vacuum analyze app.transaction, app.recurring_series, app.installment_purchase, " +
        "app.membership, app.organizer, app.category, app.income_source, " +
        "app.income_source_amount, app.income_source_adjustment, app.income_one_off, " +
        "app.income_sharing_settings, app.starting_wealth, app.card, app.card_share, " +
        "app.invoice_payment, app.invoice_transfer",
    );
    return { guest, cardId: card.id, month };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

function startServer() {
  if (!existsSync(resolve(".next/BUILD_ID"))) {
    throw new Error("sem build: rode o ponta a ponta (`npx playwright test`) antes desta etapa.");
  }
  const next = resolve("node_modules/next/dist/bin/next");
  // The app accepts its own forms only from APP_ORIGIN: here, the port of this stage.
  return spawn(process.execPath, [next, "start", "-p", String(PORT)], {
    env: { ...process.env, APP_ORIGIN: ORIGIN, PORT: String(PORT) },
    stdio: ["ignore", "ignore", "inherit"],
    detached: process.platform !== "win32",
  });
}

function stopServer(server) {
  if (!server || server.exitCode !== null) return;
  if (process.platform === "win32") {
    spawnSync("taskkill", ["/pid", String(server.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    try {
      process.kill(-server.pid, "SIGTERM");
    } catch {
      server.kill("SIGTERM");
    }
  }
}

async function waitForServer(server) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (server.exitCode !== null) throw new Error("next start parou antes de responder.");
    try {
      const response = await fetch(`${ORIGIN}/api/saude`);
      if (response.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((done) => setTimeout(done, 1_000));
  }
  throw new Error(`next start não respondeu em ${ORIGIN}/api/saude.`);
}

/** Signs in through /entrar and answers the session cookies. */
async function signIn(account) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
    const page = await context.newPage();
    await page.goto(`${ORIGIN}/entrar`);
    await page.getByTestId("signin-email").fill(account.email);
    await page.getByTestId("signin-password").fill(account.password);
    await page.getByTestId("signin-submit").click();
    await page.waitForURL(/\/(painel|antes-de-comecar|boas-vindas)$/, { timeout: 60_000 });
    if (new URL(page.url()).pathname === "/antes-de-comecar") {
      await page.getByTestId("before-acceptance-box").check();
      await page.getByTestId("before-continue").click();
      await page.waitForURL(/\/(painel|boas-vindas)$/, { timeout: 60_000 });
    }
    // The guest has no starting wealth: she may land on the welcome, which is enough here.
    if (!["/painel", "/boas-vindas"].includes(new URL(page.url()).pathname)) {
      throw new Error(`a conta de referência chegou em ${page.url()}.`);
    }
    return (await context.cookies()).map((cookie) => `${cookie.name}=${cookie.value}`).join("; ");
  } finally {
    await browser.close();
  }
}

/** One collection of `pages` with one account's cookie, 3 runs a page. */
function runLighthouse(cookie, pages) {
  rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(
    CONFIG,
    JSON.stringify({
      ci: {
        collect: {
          url: pages.map((page) => `${ORIGIN}${page}`),
          numberOfRuns: RUNS,
          chromePath: chromium.executablePath(),
          settings: {
            onlyCategories: ["performance"],
            extraHeaders: { Cookie: cookie },
            chromeFlags: "--headless=new --no-sandbox",
          },
        },
      },
    }),
    { mode: 0o600 },
  );
  const run = spawnSync(`npx --yes ${LHCI} collect --config="${CONFIG}"`, {
    stdio: "inherit",
    shell: true,
  });
  rmSync(CONFIG, { force: true });
  if (run.status !== 0) throw new Error(`lhci collect falhou (código ${run.status}).`);
}

/**
 * Measures `pages` with one account, checks with lighthouse-landed.mjs that each run measured
 * the page asked (which also strips the cookie from the reports), and answers each median.
 */
function measure(label, cookie, pages) {
  runLighthouse(cookie, pages);
  const runs = landedRuns(scrubReports(OUT_DIR), pages);
  const failures = [];
  for (const [page, { lcps, median }] of Object.entries(runs)) {
    console.log(
      `${label} ${page}: LCP por medida ${lcps.map((ms) => `${Math.round(ms)} ms`).join(", ")}; ` +
        `mediana ${Math.round(median)} ms (limite ${LCP_LIMIT_MS} ms, NFR1.40, NFR1.52).`,
    );
    if (median > LCP_LIMIT_MS) failures.push(`${label} ${page}`);
  }
  return failures;
}

async function main() {
  loadLocalEnv();
  await applyAppServerPassword();
  const startedAt = Date.now();
  const account = await createAccount();
  console.log("painel e fatura (Lighthouse): montando o volume de referência…");
  const { guest, cardId, month } = await loadVolume(account.id);
  console.log(
    `painel e fatura (Lighthouse): volume pronto em ` +
      `${((Date.now() - startedAt) / 1000).toFixed(1)} s.`,
  );
  const invoice = `/cartoes/${cardId}/fatura?mes=${month}`;

  let server;
  try {
    server = startServer();
    await waitForServer(server);
    const failures = [
      ...measure("dono:", await signIn(account), ["/painel", invoice]),
      ...measure("convidada:", await signIn(guest), [invoice]),
    ];
    if (failures.length > 0) {
      throw new Error(`LCP acima de ${LCP_LIMIT_MS} ms em: ${failures.join("; ")}.`);
    }
  } finally {
    stopServer(server);
  }
}

main().catch((error) => {
  console.error(
    `painel e fatura (Lighthouse): ${error instanceof Error ? error.message : String(error)}`,
  );
  process.exit(1);
});
