import { expect, test } from "@playwright/test";
import {
  cardToast,
  currentMonth,
  openMoreOptions,
  openQuickAdd,
  recordAndWait,
} from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// F1, F3, F6 (BR16.1, BR17.1–BR17.7): the card sheet on top of the quick record, the preview,
// "n/N" in the list, editing and deleting the whole purchase.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("cadastra o cartão por cima, parcela com prévia, edita e exclui a compra", async ({
  page,
}) => {
  const account = await confirmedAccount("Carla");
  await signIn(page, account);

  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("1500,00");
  await openMoreOptions(page);
  await page.getByTestId("record-installments").check();
  // No card yet: the card sheet opens on top (BR17.5).
  await expect(page.getByTestId("card-dialog")).toBeVisible();
  await page.getByTestId("card-name-input").fill("Nubank");
  // Closing on the 31st: the first installment is always in this month (BR17.2).
  await page.getByTestId("card-closing-day-input").fill("31");
  await page.getByTestId("card-save").click();
  await expect(page.getByTestId("card-dialog")).toBeHidden();
  // Intent 261206, U5: one card list for every purchase, with the new card chosen; work
  // 261209-usability-quick-wins (FR6.1): it is the chip of the quick record.
  await expect(page.getByTestId("record-card")).toHaveValue(/[0-9a-f-]{36}/);
  await expect(page.getByTestId("amount-input")).toHaveValue("1.500,00");

  await page.getByTestId("installment-count").selectOption("10");
  await expect(page.getByTestId("installment-preview")).toContainText("10 parcelas de R$ 150,00");
  await page.getByTestId("category-chip-Alimentação").click();
  // FR1.1: the toast names the invoice where the installments start.
  await recordAndWait(page, cardToast(currentMonth(), 10));

  const row = page.getByTestId("transaction-row").first();
  await expect(row).toContainText("1/10");
  await expect(row.getByTestId("transaction-amount")).toHaveText("− R$ 150,00");

  // The edit screen opens the whole purchase (BR17.6).
  await row.click();
  await expect(page.getByTestId("purchase-summary")).toContainText("em 10x no Nubank");
  await page.getByTestId("edit-installment-count").selectOption("3");
  await page.getByTestId("edit-save").click();
  await expect(page).toHaveURL(/\/inicio$/);
  const edited = page.getByTestId("transaction-row").first();
  await expect(edited).toContainText("1/3");
  await expect(edited.getByTestId("transaction-amount")).toHaveText("− R$ 500,00");

  // Deleting deletes every installment (BR17.7).
  await edited.click();
  await page.getByTestId("edit-delete").click();
  await expect(page.getByTestId("delete-dialog")).toContainText("Excluir compra (3 parcelas)?");
  await page.getByTestId("delete-dialog-confirm").click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(page.getByTestId("empty-state")).toBeVisible();
});
