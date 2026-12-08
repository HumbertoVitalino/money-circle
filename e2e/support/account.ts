import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { confirmationLinkFor } from "../../tests/support/mail";

export interface E2EAccount {
  email: string;
  password: string;
  displayName: string;
}

export function newAccount(): E2EAccount {
  const id = randomUUID();
  return {
    email: `e2e-${id}@teste.local`,
    password: `Senha${id.slice(0, 6)}9`,
    displayName: "Beto Teste",
  };
}

/** Creates the account through the real sign-up and confirms it with the link from the mail catcher. */
export async function signUpAndConfirm(
  page: Page,
  account: E2EAccount = newAccount(),
): Promise<E2EAccount> {
  await page.goto("/criar-conta");
  await page.getByTestId("signup-email").fill(account.email);
  await page.getByTestId("signup-password").fill(account.password);
  await page.getByTestId("signup-name").fill(account.displayName);
  // U7 (BR21.2): no account is created without the acceptance of the current texts.
  await page.getByTestId("signup-acceptance-box").check();
  await page.getByTestId("signup-submit").click();
  await expect(page.getByTestId("signup-sent")).toContainText(
    "Enviamos um link de confirmação para o seu email",
  );
  const link = await confirmationLinkFor(account.email);
  await page.goto(link);
  // Intent 261206, U4 (F1; BR2.1): the confirmation leads to the panel, which sends a new account
  // to the welcome; the U1 to U7 tests start from Lançamentos (/inicio).
  await expect(page).toHaveURL(/\/boas-vindas$/);
  await page.goto("/inicio");
  await expect(page.getByTestId("organizer-name")).toHaveText("Pessoal");
  return account;
}

/**
 * U7 (F3; BR21.3, BR21.25): signing in never activates, so the first sign-in of an account
 * without a profile (made by the admin API) stops at "Antes de começar"; this accepts the
 * current texts there, which activates the person.
 */
export async function acceptOnBeforeYouStart(page: Page): Promise<void> {
  await expect(page.getByTestId("before-you-start")).toBeVisible();
  await page.getByTestId("before-acceptance-box").check();
  await page.getByTestId("before-continue").click();
}

/** Today in Brasília as the list shows it in the "Hoje" group. */
export function todayInSaoPaulo(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
