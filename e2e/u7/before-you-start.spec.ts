import { expect, test } from "@playwright/test";
import {
  acceptancesOf,
  accountRows,
  makeAcceptancesOutdated,
  submitSignIn,
  todaysVersions,
} from "../support/account-flows";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// US1.6 (F3; BR21.4, BR21.5, BR21.24): a person whose accepted versions are not the current
// ones is sent to "Antes de começar" from every protected page, and "Continuar" records the new
// acceptance; a person who never activated can leave with "Não quero criar a conta", which
// removes her from Auth and keeps nothing.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("versão nova leva a Antes de começar, e Continuar grava o novo aceite", async ({ page }) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  await expect(page.getByTestId("organizer-name")).toHaveText("Pessoal");

  // A newer text is in force than the one Ana accepted. The proxy keeps the accepted versions
  // in the signed session_meta cookie; it is read again once the cookie is gone (security-design
  // §2), as on the next sign-in.
  await makeAcceptancesOutdated(account.email);
  await page.context().clearCookies({ name: "session_meta" });

  await page.goto("/inicio");
  await expect(page).toHaveURL(/\/antes-de-comecar$/);
  await expect(page.getByTestId("before-intro")).toContainText(
    "Atualizamos nossa política de privacidade e/ou nossos termos de uso.",
  );
  await expect(page.getByTestId("before-intro")).toContainText("Em vigor desde");
  // Who has a profile is offered "Excluir minha conta", never "Não quero criar a conta" (F3).
  await expect(page.getByTestId("delete-account-open")).toBeVisible();
  await expect(page.getByTestId("before-give-up")).toHaveCount(0);
  await expect(page.getByTestId("sign-out")).toBeVisible();

  // Every protected page leads here until the acceptance (BR21.4).
  await page.goto("/perfil");
  await expect(page).toHaveURL(/\/antes-de-comecar$/);
  await page.goto("/resumo");
  await expect(page).toHaveURL(/\/antes-de-comecar$/);

  // "Continuar" stays disabled until the box is ticked.
  const proceed = page.getByTestId("before-continue");
  await expect(proceed).toBeDisabled();
  await page.getByTestId("before-acceptance-box").check();
  await expect(proceed).toBeEnabled();
  await proceed.click();
  // Intent 261206, U4 (BR2.1, BR2.2): after the acceptance, the panel sends her to the welcome.
  await expect(page).toHaveURL(/\/boas-vindas$/);
  await page.goto("/inicio");
  await expect(page.getByTestId("organizer-name")).toHaveText("Pessoal");

  const current = todaysVersions();
  const stored = await acceptancesOf(account.email);
  expect(stored).toHaveLength(2);
  expect(stored[0]).toEqual({
    policyVersion: current.policyVersion,
    termsVersion: current.termsVersion,
    channel: "before-you-start",
  });

  // With the current acceptance, "Antes de começar" itself sends to the panel (intent 261206,
  // U4), which sends her to the welcome.
  await page.goto("/antes-de-comecar");
  await expect(page).toHaveURL(/\/boas-vindas$/);
});

test("Não quero criar a conta, para quem não ativou, não guarda nada", async ({ page }) => {
  const account = await confirmedAccount("Caio");
  // Signing in never activates: without a profile, the first access stops here (BR21.25).
  await submitSignIn(page, account, /\/antes-de-comecar$/);
  await expect(page.getByTestId("before-intro")).toHaveText(
    "Para usar o Orçabeto, leia e aceite a política de privacidade e os termos de uso.",
  );
  await expect(page.getByTestId("before-give-up")).toBeVisible();
  await expect(page.getByTestId("delete-account-open")).toHaveCount(0);
  await page.goto("/inicio");
  await expect(page).toHaveURL(/\/antes-de-comecar$/);
  expect(await accountRows(account.email)).toEqual({ authUsers: 1, profiles: 0 });

  await page.getByTestId("before-give-up").click();
  await expect(page).toHaveURL(/\/entrar\?aviso=nada-guardado$/);
  await expect(page.getByTestId("signin-notice")).toHaveText("Nada foi guardado.");
  expect(await accountRows(account.email)).toEqual({ authUsers: 0, profiles: 0 });

  // The credential is gone with the Auth user (BR21.24).
  await page.getByTestId("signin-email").fill(account.email);
  await page.getByTestId("signin-password").fill(account.password);
  await page.getByTestId("signin-submit").click();
  await expect(page.getByTestId("signin-message")).toHaveText("Email ou senha incorretos.");
});
