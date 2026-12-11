import { expect, test } from "@playwright/test";
import { recoveryLinkFor } from "../../tests/support/mail";
import { submitSignIn } from "../support/account-flows";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// US1.3 (F4; BR21.9–BR21.11, BR21.20): "Esqueci minha senha" carries the typed email to T2
// without the address, the link from the local mail catcher is spent only by "Continuar", the
// new password signs the other devices out, and the same link opened again is "já foi usado".
test.beforeEach(async () => {
  // Also clears the recovery limiter (1 a minute, 5 an hour per email), kept in the same table.
  await resetAuthAttempts();
});

test("pedir o link, abrir, Continuar, salvar e reusar o link", async ({ page, browser }) => {
  const account = await confirmedAccount("Rita");
  // Rita is signed in on another device, which the new password must sign out (BR21.11).
  await signIn(page, account);
  await expect(page.getByTestId("organizer-name")).toHaveText("Pessoal");

  const context = await browser.newContext();
  const phone = await context.newPage();
  await phone.goto("/entrar");
  await phone.getByTestId("signin-email").fill(account.email);
  await phone.getByTestId("forgot-password").click();
  // BR21.20: the email goes along in the tab, never in the address.
  await expect(phone).toHaveURL(/\/recuperar-senha$/);
  await expect(phone.getByTestId("recovery-email")).toHaveValue(account.email);
  await phone.getByTestId("recovery-submit").click();
  await expect(phone.getByTestId("recovery-message")).toHaveText(
    "Se houver uma conta com este email, enviamos um link para criar uma nova senha.",
  );

  // The admin-made account received no other email: the first one is the recovery's.
  const link = await recoveryLinkFor(account.email);
  expect(new URL(link).pathname).toBe("/auth/recuperar");

  // Opening the address spends nothing (an email scanner may open it first).
  await phone.goto(link);
  await expect(phone.getByTestId("recovery-continue")).toBeVisible();
  await phone.reload();
  await expect(phone.getByTestId("recovery-continue")).toBeVisible();
  await phone.getByTestId("recovery-continue").click();
  await expect(phone).toHaveURL(/\/nova-senha$/);

  // A weak password is refused on the screen, then the new one is saved.
  const newPassword = `${account.password}x7`;
  await phone.getByTestId("new-password").fill("curta");
  await phone.getByTestId("new-password-submit").click();
  await expect(
    phone.getByText("A senha precisa ter pelo menos 8 caracteres, com letras e números"),
  ).toBeVisible();
  await phone.getByTestId("new-password").fill(newPassword);
  await phone.getByTestId("new-password-submit").click();
  await expect(phone).toHaveURL(/\/inicio\?aviso=senha-alterada$/);
  await expect(phone.getByTestId("password-changed")).toHaveText("Senha alterada.");
  await expect(phone.getByTestId("organizer-name")).toHaveText("Pessoal");

  // The same link again: "Este link já foi usado", with "Pedir outro link" (BR21.10).
  await phone.goto(link);
  await phone.getByTestId("recovery-continue").click();
  await expect(phone.getByTestId("recovery-link-message")).toHaveText("Este link já foi usado");
  await expect(phone.getByTestId("recovery-ask-again")).toBeVisible();

  // The other device was signed out: its next page leaves for "Entrar" without the data.
  await page.goto("/inicio");
  await expect(page).toHaveURL(/\/entrar(\?.*)?$/);
  await expect(page.getByTestId("organizer-name")).toHaveCount(0);

  // The old password no longer works; the new one does.
  const fresh = await browser.newContext();
  const laptop = await fresh.newPage();
  await submitSignIn(laptop, account, /\/entrar$/);
  await expect(laptop.getByTestId("signin-message")).toHaveText("Email ou senha incorretos.");
  // Intent 261206, U4 (BR2.1): she has no income or wealth, so the panel sends her to the welcome.
  await submitSignIn(laptop, { ...account, password: newPassword }, /\/boas-vindas$/);
  await laptop.goto("/inicio");
  await expect(laptop.getByTestId("organizer-name")).toHaveText("Pessoal");
  await fresh.close();
  await context.close();
});
