import { expect, test } from "@playwright/test";
import { signUpAndConfirm } from "../support/account";

// NFR2.1: with the quick record open, recording takes exactly three actions: type the amount,
// tap the category and tap "Registrar".
test("registrar em exatamente três ações", async ({ page }) => {
  await signUpAndConfirm(page);
  await page.getByTestId("fab-add").click();
  // Intent 261215 (FR2.1): the sheet opens with the keyboard closed, the focus on itself.
  await expect(page.getByRole("dialog", { name: "Novo gasto" })).toBeFocused();

  const actions = [
    // 1. the amount: a tap opens the keyboard and the digits enter into the cents (FR2.3, FR5.2)
    () => page.getByTestId("amount-input").fill("50,00"),
    () => page.getByTestId("category-chip-Alimentação").click(), // 2. the category
    () => page.getByTestId("record-button").click(), // 3. Registrar
  ];
  for (const action of actions) await action();

  expect(actions).toHaveLength(3);
  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");
  await expect(page.getByTestId("transaction-row")).toHaveCount(1);
  await expect(page.getByTestId("transaction-amount").first()).toHaveText("− R$ 50,00");
});
