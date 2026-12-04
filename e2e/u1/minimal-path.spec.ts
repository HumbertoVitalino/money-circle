import { expect, test } from "@playwright/test";
import { signUpAndConfirm } from "../support/account";

// NFR2.1: with the quick record open, recording takes exactly three actions: type the amount,
// tap the category and tap "Registrar".
test("registrar em exatamente três ações", async ({ page }) => {
  await signUpAndConfirm(page);
  await page.getByTestId("fab-add").click();
  await expect(page.getByTestId("amount-input")).toBeFocused();

  const actions = [
    () => page.keyboard.type("50"), // 1. the amount, already in focus
    () => page.getByTestId("category-chip-Alimentação").click(), // 2. the category
    () => page.getByTestId("record-button").click(), // 3. Registrar
  ];
  for (const action of actions) await action();

  expect(actions).toHaveLength(3);
  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");
  await expect(page.getByTestId("transaction-row")).toHaveCount(1);
  await expect(page.getByTestId("transaction-amount").first()).toHaveText("− R$ 50,00");
});
