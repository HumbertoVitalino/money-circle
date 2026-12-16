import { expect, test } from "@playwright/test";
import {
  currentMonth,
  openMoreOptions,
  openQuickAdd,
  previousMonth,
  recordAndWait,
} from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// F1, F3, F4, F5 (BR15.1–BR15.6, AC2.10.1, AC2.10.3): "Repetir todo mês" started last month shows
// up in this month; "este e os próximos" changes it; ending it from this month removes it.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("repete todo mês, aparece no mês seguinte, muda este e os próximos e encerra", async ({
  page,
}) => {
  const account = await confirmedAccount("Rafa");
  await signIn(page, account);

  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("2000,00");
  await page.getByTestId("category-chip-Moradia").click();
  // Intent 261215 (FR3.1, FR3.3): the date is on view, in "Outra data" of the Quando line.
  await page.getByTestId("record-date").fill(`${previousMonth()}-01`);
  await openMoreOptions(page);
  await page.getByTestId("record-description").fill("Aluguel");
  await page.getByTestId("record-recurring").check();
  await recordAndWait(page);

  // This month's occurrence was written when the month was opened (BR14.8, BR15.6).
  await page.reload();
  const row = page.getByTestId("transaction-row").first();
  await expect(row).toContainText("Aluguel");
  await expect(row).toContainText("recorrente");
  await expect(row.getByTestId("transaction-amount")).toHaveText("− R$ 2.000,00");

  // "Este e os próximos" from this month (AC2.10.1).
  await row.click();
  await expect(page).toHaveURL(/\/lancamentos\/[0-9a-f-]{36}$/);
  await page.getByTestId("amount-input").fill("2100,00");
  await page.getByTestId("edit-save").click();
  await page.getByTestId("save-scope-forward").check();
  await page.getByTestId("scope-continue").click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(
    page.getByTestId("transaction-row").first().getByTestId("transaction-amount"),
  ).toHaveText("− R$ 2.100,00");

  // T11: ending it from this month removes this month's occurrence (AC2.10.3).
  await page.goto("/perfil/recorrentes");
  await expect(page.getByTestId("recurring-row-Aluguel")).toContainText("R$ 2.100,00");
  await page.getByTestId("recurring-end-Aluguel").click();
  await page.getByTestId("end-month").selectOption(currentMonth());
  await page.getByTestId("end-dialog-confirm").click();
  await expect(page.getByTestId("toast")).toHaveText("Recorrente encerrado.");
  await expect(page.getByTestId("recurring-empty")).toBeVisible();
  await page.goto("/inicio");
  await expect(page.getByTestId("empty-state")).toBeVisible();
});
