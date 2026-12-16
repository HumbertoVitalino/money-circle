import { expect, test } from "@playwright/test";
import { todayInSaoPaulo } from "../support/account";
import {
  currentMonth,
  openMoreOptions,
  openQuickAdd,
  recordAndWait,
  secondOrganizer,
} from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// F1, F2 (BR14.1–BR14.4): an expense with its date, organizer and description, and "Desfazer".
// Since intent 261206 (U1: BR4.1) the quick record holds only expenses.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("registra um gasto com data, organizador e descrição", async ({ page }) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  await secondOrganizer(account.email, "Casa");
  await page.reload();

  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("4000,00");
  // Intent 261215 (FR3.5): the organizer has its own control; the date is the Quando line.
  await page.getByTestId("quick-add-context").click();
  await page.getByTestId("record-organizer").selectOption({ label: "Casa" });
  await expect(page.getByTestId("category-chip-Moradia")).toBeVisible();
  const today = todayInSaoPaulo();
  const day = today.endsWith("-01") ? today : `${currentMonth()}-01`;
  await page.getByTestId("record-date").fill(day);
  await expect(page.getByRole("group", { name: "Quando" })).toBeVisible();
  await page.getByTestId("category-chip-Moradia").click();
  await openMoreOptions(page);
  await page.getByTestId("record-description").fill("Aluguel de novembro");
  await expect(page.getByTestId("record-description-count")).toHaveText("19 de 140 caracteres");
  await recordAndWait(page);

  // The chosen organizer became the last used one (BR14.2).
  await page.reload();
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");
  const row = page.getByTestId("transaction-row").first();
  await expect(row).toContainText("Aluguel de novembro");
  await expect(row.getByTestId("transaction-amount")).toHaveText("− R$ 4.000,00");
});

test("desfaz o que acabou de registrar", async ({ page }) => {
  const account = await confirmedAccount("Beto");
  await signIn(page, account);
  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("42,00");
  await page.getByTestId("category-chip-Mercado").click();
  await recordAndWait(page);
  await expect(page.getByTestId("transaction-row")).toHaveCount(1);

  await page.getByTestId("toast-undo").click();
  await expect(page.getByTestId("toast")).toHaveText("Registro desfeito.");
  await expect(page.getByTestId("transaction-row")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("empty-state")).toBeVisible();
});
