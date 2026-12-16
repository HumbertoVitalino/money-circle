import { devices, expect, test } from "@playwright/test";
import { confirmationLinkFor } from "../../tests/support/mail";
import { newAccount } from "../support/account";

// NFR8.1: the sign-up and the quick record can be used with the keyboard only. Keyboard use is
// checked on a desktop browser: the mobile emulation does not move the focus to links and
// buttons with Tab, as phones do not.
test.use({ ...devices["Desktop Chrome"] });

async function tabUntil(page: import("@playwright/test").Page, testId: string) {
  const target = page.getByTestId(testId);
  for (
    let i = 0;
    i < 15 && !(await target.evaluate((el) => el === document.activeElement));
    i += 1
  ) {
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

test("criar conta e registrar um gasto só com o teclado", async ({ page }) => {
  const account = newAccount();
  await page.goto("/criar-conta");

  await tabUntil(page, "signup-email");
  await page.keyboard.type(account.email);
  await page.keyboard.press("Tab");
  await page.keyboard.type(account.password);
  await page.keyboard.press("Tab");
  await page.keyboard.type(account.displayName);
  // U7 (BR21.2): the acceptance box, then "Criar conta".
  await tabUntil(page, "signup-acceptance-box");
  await page.keyboard.press("Space");
  await tabUntil(page, "signup-submit");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("signup-sent")).toBeVisible();

  // Opening the email link is the only step outside the page.
  await page.goto(await confirmationLinkFor(account.email));
  // Intent 261206, U4 (BR2.1): a new account lands on the welcome; Lançamentos is one step away.
  await expect(page).toHaveURL(/\/boas-vindas$/);
  await page.goto("/inicio");
  // The home streams in after its loading state; wait until it is shown.
  await expect(page.getByTestId("fab-add")).toBeVisible();

  await tabUntil(page, "fab-add");
  await page.keyboard.press("Enter");

  // Intent 261215 (FR2.1, FR2.2): the sheet takes the focus; Tab reaches the amount.
  await expect(page.getByRole("dialog", { name: "Novo gasto" })).toBeFocused();
  await tabUntil(page, "amount-input");
  await page.keyboard.type("5000");
  await page.keyboard.press("Enter"); // to the categories
  await expect(page.getByTestId("category-chip-Alimentação")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("category-chip-Alimentação")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await tabUntil(page, "record-button");
  await page.keyboard.press("Enter");

  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");
  await expect(page.getByTestId("transaction-row").first()).toContainText("Alimentação");
  // Focus goes back to the (+) button when the quick record closes.
  await expect(page.getByTestId("fab-add")).toBeFocused();
});

test("entrar só com o teclado", async ({ page, context }) => {
  const account = newAccount();
  await page.goto("/criar-conta");
  await page.getByTestId("signup-email").fill(account.email);
  await page.getByTestId("signup-password").fill(account.password);
  await page.getByTestId("signup-name").fill(account.displayName);
  await page.getByTestId("signup-acceptance-box").check();
  await page.getByTestId("signup-submit").click();
  await page.goto(await confirmationLinkFor(account.email));
  await context.clearCookies();

  await page.goto("/entrar");
  await tabUntil(page, "signin-email");
  await page.keyboard.type(account.email);
  await page.keyboard.press("Tab");
  await page.keyboard.type(account.password);
  await page.keyboard.press("Enter");
  // Intent 261206, U4 (BR2.1): the panel sends a new account to the welcome.
  await expect(page).toHaveURL(/\/boas-vindas$/);
});
