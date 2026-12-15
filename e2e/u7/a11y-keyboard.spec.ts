import AxeBuilder from "@axe-core/playwright";
import { waitForAnimations } from "../support/animations";
import { devices, expect, type Page, test } from "@playwright/test";
import { confirmationLinkFor, recoveryLinkFor } from "../../tests/support/mail";
import { newAccount } from "../support/account";
import { accountRows, acceptancesOf, submitSignIn } from "../support/account-flows";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// NFR8.7: no WCAG 2.1 AA violation in T1 (with the acceptance box and the policy over the form),
// "Antes de começar", T2, "Criar nova senha", Perfil with the U7 items and the deletion dialog;
// creating the account with the acceptance, changing the theme and deleting the account with the
// keyboard only. Keyboard use is checked on a desktop browser, as in U1–U6.
test.use({ ...devices["Desktop Chrome"] });

test.beforeEach(async () => {
  await resetAuthAttempts();
});

async function expectNoViolations(page: Page, name: string) {
  // The page title is rewritten after a server action; wait for it, then axe checks the page.
  await expect(page, name).toHaveTitle(/\S/);
  await waitForAnimations(page);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
  );
  expect(summary, name).toEqual([]);
}

async function tabUntil(page: Page, testId: string) {
  const target = page.getByTestId(testId);
  for (
    let i = 0;
    i < 60 && !(await target.evaluate((el) => el === document.activeElement));
    i += 1
  ) {
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

test("telas da U7 sem violação AA (NFR8.7)", async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });

  // T1 with the acceptance box, its error, and the policy open over the form.
  await page.goto("/criar-conta");
  await expect(page.getByTestId("signup-acceptance-box")).toBeVisible();
  await expectNoViolations(page, "criar conta com a caixa de aceite (T1)");
  await page.getByTestId("signup-submit").click();
  await expect(page.getByTestId("signup-acceptance-error")).toBeVisible();
  await expectNoViolations(page, "criar conta com os erros (T1)");
  await page.getByTestId("signup-acceptance-policy-link").click();
  await expect(page.getByTestId("signup-acceptance-policy-dialog")).toBeVisible();
  await expectNoViolations(page, "política de privacidade por cima do formulário");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("signup-acceptance-policy-link")).toBeFocused();

  // "Antes de começar": the first access of an account without a profile (F3).
  const caio = await confirmedAccount("Caio");
  const caioContext = await browser.newContext({ ...devices["Desktop Chrome"] });
  const caioPage = await caioContext.newPage();
  await submitSignIn(caioPage, caio, /\/antes-de-comecar$/);
  await expect(caioPage.getByTestId("before-you-start")).toBeVisible();
  await expectNoViolations(caioPage, "Antes de começar (F3)");
  await caioContext.close();

  // T2, the "Continuar" of the link and "Criar nova senha".
  const rita = await confirmedAccount("Rita");
  await page.goto("/recuperar-senha");
  await expect(page.getByTestId("recovery-email")).toBeVisible();
  await expectNoViolations(page, "recuperar a senha (T2)");
  await page.getByTestId("recovery-email").fill(rita.email);
  await page.getByTestId("recovery-submit").click();
  await expect(page.getByTestId("recovery-message")).toBeVisible();
  await expectNoViolations(page, "recuperar a senha, pedido enviado (T2)");
  await page.goto(await recoveryLinkFor(rita.email));
  await expect(page.getByTestId("recovery-continue")).toBeVisible();
  await expectNoViolations(page, "Continuar do link de recuperação");
  await page.getByTestId("recovery-continue").click();
  await expect(page).toHaveURL(/\/nova-senha$/);
  await expect(page.getByTestId("new-password")).toBeVisible();
  await expectNoViolations(page, "criar nova senha");
  await page.getByTestId("new-password-submit").click();
  await expect(page.getByTestId("new-password")).toHaveAttribute("aria-invalid", "true");
  await expectNoViolations(page, "criar nova senha com o erro");

  // Perfil with Tema, Privacidade e dados, Sair and Excluir minha conta, and the dialog.
  await page.context().clearCookies();
  const lia = await confirmedAccount("Lia");
  await signIn(page, lia);
  await page.goto("/perfil");
  await expect(page.getByTestId("theme-selector")).toBeVisible();
  await expect(page.getByTestId("delete-account-open")).toBeVisible();
  await expectNoViolations(page, "Perfil com os itens da U7 (F7)");
  await page.getByTestId("profile-item-privacy").click();
  await expect(page).toHaveURL(/\/perfil\/privacidade$/);
  await expect(page.getByTestId("privacy-accepted")).toBeVisible();
  await expectNoViolations(page, "Privacidade e dados (F6)");
  await page.goto("/perfil");
  await page.getByTestId("delete-account-open").click();
  await expect(page.getByTestId("delete-account-dialog")).toBeVisible();
  await expectNoViolations(page, "diálogo de exclusão da conta (F8)");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("delete-account-open")).toBeFocused();
});

test("criar conta com aceite, trocar o tema e excluir a conta só com o teclado (NFR8.7)", async ({
  page,
}) => {
  const account = newAccount();
  await page.goto("/criar-conta");

  // T1: the fields, the policy opened and closed with the keyboard, the box and "Criar conta".
  await tabUntil(page, "signup-email");
  await page.keyboard.type(account.email);
  await page.keyboard.press("Tab");
  await page.keyboard.type(account.password);
  await page.keyboard.press("Tab");
  await page.keyboard.type(account.displayName);
  await tabUntil(page, "signup-acceptance-box");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("signup-acceptance-box")).toBeChecked();
  await tabUntil(page, "signup-acceptance-policy-link");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("signup-acceptance-policy-dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("signup-acceptance-policy-dialog")).toBeHidden();
  await expect(page.getByTestId("signup-acceptance-policy-link")).toBeFocused();
  await tabUntil(page, "signup-submit");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("signup-sent")).toBeVisible();

  // Opening the email link is the only step outside the page.
  await page.goto(await confirmationLinkFor(account.email));
  // Intent 261206, U4 (BR2.1): a new account lands on the welcome.
  await expect(page).toHaveURL(/\/boas-vindas$/);
  expect(await acceptancesOf(account.email)).toHaveLength(1);

  // Tema: the radio group is one Tab stop and the arrows choose inside it (BR21.15).
  await page.goto("/perfil");
  await expect(page.getByTestId("theme-selector")).toBeVisible();
  await tabUntil(page, "theme-selector-automatic");
  await expect(page.getByTestId("theme-selector-automatic")).toBeChecked();
  // Each arrow applies at once and is kept by the server before the next one. The arrow is held
  // for 50 ms, as a person's key press is: the radio group moves the focus on a timer after the
  // keydown and selects the focused item only while the arrow is still down (Radix), which an
  // instant keydown+keyup can miss while the page is busy rendering.
  const themeCookie = async () =>
    (await page.context().cookies()).find((c) => c.name === "theme")?.value;
  await page.keyboard.press("ArrowRight", { delay: 50 });
  await expect(page.getByTestId("theme-selector-light")).toBeChecked();
  await expect(page.locator("html")).toHaveClass(/\blight\b/);
  await expect.poll(themeCookie).toBe("light");
  await page.keyboard.press("ArrowRight", { delay: 50 });
  await expect(page.getByTestId("theme-selector-dark")).toBeChecked();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  // The choice is kept for this device: the next page is already dark before the first paint.
  await expect.poll(themeCookie).toBe("dark");
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await expect(page.getByTestId("theme-selector-dark")).toBeChecked();

  // Excluir minha conta: open, type EXCLUIR, confirm, all with the keyboard (BR21.16).
  await tabUntil(page, "delete-account-open");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("delete-account-dialog")).toBeVisible();
  await tabUntil(page, "delete-account-confirmation");
  await page.keyboard.type("EXCLUIR");
  await tabUntil(page, "delete-account-dialog-confirm");
  await expect(page.getByTestId("delete-account-dialog-confirm")).toBeEnabled();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/entrar\?aviso=conta-excluida$/);
  await expect(page.getByTestId("signin-notice")).toHaveText("Sua conta foi excluída.");
  expect(await accountRows(account.email)).toEqual({ authUsers: 0, profiles: 0 });
});
