import { expect, test } from "@playwright/test";
import { signUpAndConfirm } from "../support/account";

// The walking skeleton demonstration (US1.1, US1.5, US2.1, US3.4): create an account, confirm
// it with the link from the mail catcher, land on the empty "Pessoal", record R$ 50,00 in
// Alimentação and see it at the top of the list with today's date.
test("criar conta, confirmar e registrar o primeiro gasto", async ({ page }) => {
  await signUpAndConfirm(page);

  await expect(page.getByTestId("empty-state")).toHaveText(
    "Nada por aqui ainda.Que tal registrar o primeiro gasto?Registrar gasto",
  );

  await page.getByTestId("fab-add").click();
  // Intent 261215 (FR2.1): the sheet opens with the keyboard closed.
  await expect(page.getByRole("dialog", { name: "Novo gasto" })).toBeFocused();
  await page.getByTestId("amount-input").fill("50,00");
  await page.getByTestId("category-chip-Alimentação").click();
  await page.getByTestId("record-button").click();

  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");
  await expect(page.getByTestId("quick-add")).toBeHidden();
  const first = page.getByTestId("transaction-row").first();
  await expect(first).toContainText("Alimentação");
  await expect(first.getByTestId("transaction-amount")).toHaveText("− R$ 50,00");
  await expect(page.getByTestId("day-label").first()).toHaveText("Hoje");

  // The row survives a reload: it was written to the database.
  await page.reload();
  await expect(page.getByTestId("transaction-row").first()).toContainText("Alimentação");
  await expect(page.getByTestId("day-label").first()).toHaveText("Hoje");
});

test("a segunda entrada não cria outro espaço pessoal (AC1.5.2)", async ({ page, context }) => {
  const account = await signUpAndConfirm(page);
  await context.clearCookies();
  await page.goto("/entrar");
  await page.getByTestId("signin-email").fill(account.email);
  await page.getByTestId("signin-password").fill(account.password);
  await page.getByTestId("signin-submit").click();
  // Intent 261206, U4 (BR2.1): an account without income or wealth lands on the welcome.
  await expect(page).toHaveURL(/\/boas-vindas$/);
  await page.goto("/inicio");
  await expect(page.getByTestId("organizer-name")).toHaveText("Pessoal");

  await page.getByTestId("profile-link").click();
  await expect(page.getByTestId("profile-name")).toHaveText(account.displayName);
  await expect(page.getByTestId("profile-email")).toHaveText(account.email);
});
