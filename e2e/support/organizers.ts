import { randomUUID } from "node:crypto";
import { type Browser, expect, type Page } from "@playwright/test";
import postgres from "postgres";
import { invitationLinkFor } from "../../tests/support/mail";
import { acceptOnBeforeYouStart, type E2EAccount } from "./account";

// U3 end-to-end helpers: confirmed accounts made with the local admin API (local stack only),
// sign-in through the screen, and the switcher, Members tab and invitation steps.

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set; run \`npm run db:start\``);
  return value;
}

/** The migration owner of the local database, for arrangements a person cannot make. */
export async function withAdmin<T>(work: (sql: postgres.Sql) => Promise<T>): Promise<T> {
  const sql = postgres(required("LOCAL_DB_ADMIN_URL"), {
    max: 1,
    prepare: false,
    onnotice: () => {},
  });
  try {
    return await work(sql);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

/**
 * All local requests share one client address, so the sign-in limit of 20 per 15 minutes is
 * reached by a long local run; the U3 tests start each from clean counters.
 */
export async function resetAuthAttempts(): Promise<void> {
  await withAdmin((sql) => sql`delete from private.auth_attempt`);
}

/** A confirmed account created by the admin API of the local Supabase. */
export async function confirmedAccount(displayName: string): Promise<E2EAccount> {
  const id = randomUUID();
  const account = {
    email: `e2e-${id}@teste.local`,
    password: `Senha${id.slice(0, 6)}9`,
    displayName,
  };
  const response = await fetch(`${required("SUPABASE_URL")}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: required("LOCAL_SECRET_KEY"),
      authorization: `Bearer ${required("LOCAL_SECRET_KEY")}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      email: account.email,
      password: account.password,
      email_confirm: true,
      user_metadata: { display_name: displayName },
    }),
  });
  if (!response.ok) throw new Error(`admin createUser failed: HTTP ${response.status}`);
  return account;
}

/**
 * Intent 261206, U4 (F1; BR2.1, BR2.2): signing in lands on the panel, which sends a person
 * without any income source, shared organizer or "Fazer depois" to the guided steps (261220).
 */
export const SIGNED_IN_LANDING = /\/(?:painel|boas-vindas)$/;

/** Intent 261220 (FR4.3): "Você entrou em [organizador]". */
export const JOINED = /\/boas-vindas\/organizador\/[0-9a-f-]{36}$/;

/**
 * Signs in through the screen. With `landing`, waits for that page; without it, waits for the
 * panel (or the welcome) and then opens Lançamentos (/inicio), where the U1 to U7 tests start.
 */
export async function signIn(page: Page, account: E2EAccount, landing?: RegExp) {
  const expected = landing ?? SIGNED_IN_LANDING;
  await page.goto("/entrar");
  await page.getByTestId("signin-email").fill(account.email);
  await page.getByTestId("signin-password").fill(account.password);
  await page.getByTestId("signin-submit").click();
  // U7: the first sign-in of an account made by the admin API goes through "Antes de começar".
  await expect(page).toHaveURL(new RegExp(`(?:${expected.source})|/antes-de-comecar$`));
  if (new URL(page.url()).pathname === "/antes-de-comecar") await acceptOnBeforeYouStart(page);
  await expect(page).toHaveURL(expected);
  if (!landing) await openLancamentos(page);
}

/** Opens the organizer's Lançamentos (/inicio) and waits for it. */
export async function openLancamentos(page: Page) {
  await page.goto("/inicio");
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(page.getByTestId("organizer-name")).toBeVisible();
}

export async function createOrganizer(page: Page, name: string) {
  await page.getByTestId("organizer-switcher").click();
  await page.getByTestId("create-organizer").click();
  await page.getByTestId("organizer-name-input").fill(name);
  await page.getByTestId("organizer-create-save").click();
  await expect(page.getByTestId("organizer-name")).toHaveText(name);
  // Intent 261220 (FR2.3): a new organizer offers the invitation right away, once.
  await page.getByTestId("invite-cancel").click();
  await expect(page.getByTestId("invite-dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/inicio$/);
}

export async function openMembers(page: Page) {
  await page.getByTestId("tab-members").click();
  await expect(page).toHaveURL(/\/membros$/);
  await expect(page.getByTestId("invite-button")).toBeVisible();
}

export async function invite(page: Page, email: string) {
  await page.getByTestId("invite-button").click();
  await page.getByTestId("invite-email-input").fill(email);
  await page.getByTestId("invite-send").click();
  // Intent 261220 (FR3.2): the result stays open with the link to share.
  await expect(page.getByTestId("invite-sent")).toHaveText(`Convite enviado para ${email}`);
  await page.getByTestId("invite-done").click();
  await expect(page.getByTestId("invite-dialog")).toHaveCount(0);
}

/** Signs `account` in on a new browser context and accepts the invitation of its email. */
export async function acceptInNewContext(
  browser: Browser,
  account: E2EAccount,
  organizerName: string,
) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await signIn(page, account);
  await page.goto(await invitationLinkFor(account.email));
  // Intent 261220 (FR4.3): the acceptance leads to the confirmation.
  await expect(page).toHaveURL(JOINED);
  await expect(page.getByTestId("joined-title")).toHaveText(`Você entrou em ${organizerName}`);
  await openLancamentos(page);
  await expect(page.getByTestId("organizer-name")).toHaveText(organizerName);
  return { context, page };
}

export async function recordExpense(page: Page, amount: string) {
  await page.getByTestId("fab-add").click();
  await page.getByTestId("amount-input").fill(amount);
  await page.locator('[data-testid^="category-chip-"]').first().click();
  await page.getByTestId("record-button").click();
  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");
}
