import { expect, test } from "@playwright/test";
import { confirmationLinkFor, countMessagesTo } from "../../tests/support/mail";
import { newAccount } from "../support/account";
import { acceptancesOf, todaysVersions } from "../support/account-flows";
import { resetAuthAttempts } from "../support/organizers";

// US1.6 (F1; BR21.1–BR21.3, BR21.25): "Criar conta" needs the acceptance box. Without it nothing
// is created and no email leaves; with it, the confirmation activates the person and records the
// acceptance of the current versions through the sign-up form.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("criar conta sem a caixa não cria nada; com a caixa, o aceite fica gravado", async ({
  page,
}) => {
  const account = newAccount();
  await page.goto("/criar-conta");
  await page.getByTestId("signup-email").fill(account.email);
  await page.getByTestId("signup-password").fill(account.password);
  await page.getByTestId("signup-name").fill(account.displayName);
  const box = page.getByTestId("signup-acceptance-box");
  await expect(box).not.toBeChecked();

  // Without the box: the error is tied to it and nothing was created (BR21.2).
  await page.getByTestId("signup-submit").click();
  await expect(page.getByTestId("signup-acceptance-error")).toHaveText(
    "Para criar a conta, aceite a política de privacidade e os termos de uso.",
  );
  await expect(box).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByTestId("signup-sent")).toHaveCount(0);
  // What was typed stays (NFR9.1).
  await expect(page.getByTestId("signup-email")).toHaveValue(account.email);
  await expect(page.getByTestId("signup-name")).toHaveValue(account.displayName);
  expect(await countMessagesTo(account.email)).toBe(0);

  // The policy opens over the form and closes back to its link, keeping the form (BR21.1).
  await page.getByTestId("signup-acceptance-policy-link").click();
  const dialog = page.getByTestId("signup-acceptance-policy-dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { level: 2 }).first()).toBeVisible();
  await page.getByTestId("signup-acceptance-policy-close").click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("signup-acceptance-policy-link")).toBeFocused();
  await expect(page).toHaveURL(/\/criar-conta$/);
  await expect(page.getByTestId("signup-email")).toHaveValue(account.email);

  // With the box: the email is sent and the confirmation lands on Início.
  await box.check();
  await expect(page.getByTestId("signup-acceptance-error")).toHaveCount(0);
  await page.getByTestId("signup-submit").click();
  await expect(page.getByTestId("signup-sent")).toContainText(
    "Enviamos um link de confirmação para o seu email",
  );
  await page.goto(await confirmationLinkFor(account.email));
  // Intent 261206, U4 (BR2.1): a new account lands on the welcome.
  await expect(page).toHaveURL(/\/boas-vindas$/);
  await page.goto("/inicio");
  await expect(page.getByTestId("organizer-name")).toHaveText("Pessoal");

  // BR21.3: one acceptance, of today's versions, through the sign-up form.
  const current = todaysVersions();
  expect(await acceptancesOf(account.email)).toEqual([
    {
      policyVersion: current.policyVersion,
      termsVersion: current.termsVersion,
      channel: "signup-form",
    },
  ]);

  // "Privacidade e dados" shows the same acceptance to the person (BR21.14).
  await page.goto("/perfil");
  await page.getByTestId("profile-item-privacy").click();
  await expect(page).toHaveURL(/\/perfil\/privacidade$/);
  await expect(page.getByTestId("privacy-accepted")).toContainText(
    `a política na versão ${current.policyVersion} e os termos na versão ${current.termsVersion}`,
  );
});
