import { expect, test } from "@playwright/test";
import {
  cardToast,
  currentMonth,
  openMoreOptions,
  openQuickAdd,
  recordAndWait,
} from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";
import { monthFromNow } from "../support/overview";

// Intent 261209 (FR4.1 to FR4.4, NFR2, NFR5): a purchase typed by the value of each installment
// is saved with its total, and every month shows the installment typed.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("lança R$ 100,00 por parcela em 3x e grava o total de R$ 300,00 (FR4)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const account = await confirmedAccount("Lia");
  await signIn(page, account);

  await openQuickAdd(page);
  await openMoreOptions(page);
  await page.getByTestId("record-installments").check();
  await expect(page.getByTestId("card-dialog")).toBeVisible();
  await page.getByTestId("card-name-input").fill("Nubank");
  // Closing on the 31st: the first installment is in this month (BR17.2).
  await page.getByTestId("card-closing-day-input").fill("31");
  await page.getByTestId("card-save").click();
  await expect(page.getByTestId("card-dialog")).toBeHidden();
  await page.getByTestId("installment-count").selectOption("3");

  // "Valor total" comes checked; "Valor da parcela" renames the field and shows the total.
  await expect(page.getByTestId("installment-amount-mode-total")).toBeChecked();
  await page.getByTestId("installment-amount-mode-installment").check();
  await expect(page.getByRole("textbox", { name: "Valor da parcela em reais" })).toBeVisible();
  await page.getByTestId("amount-input").fill("100,00");
  await expect(page.getByTestId("installment-total")).toHaveText("Total: R$ 300,00");
  await expect(page.getByTestId("installment-preview")).toContainText("3 parcelas de R$ 100,00");
  await page.getByTestId("category-chip-Mercado").click();
  await expectNoViolations(page, "Parcelar pelo valor da parcela");
  // Work 261209-usability-quick-wins (FR1.1): the toast names the invoice of the first one.
  await recordAndWait(page, cardToast(currentMonth(), 3));

  // R$ 100,00 in each of the 3 months.
  for (const [offset, label] of [
    [0, "1/3"],
    [1, "2/3"],
    [2, "3/3"],
  ] as const) {
    await page.goto(offset === 0 ? "/inicio" : `/inicio?mes=${monthFromNow(offset)}`);
    const row = page.getByTestId("transaction-row").first();
    await expect(row).toContainText(label);
    await expect(row.getByTestId("transaction-amount")).toHaveText("− R$ 100,00");
  }

  // The edit screen keeps the total, R$ 300,00, and shows R$ 100,00 by installment.
  await page.getByTestId("transaction-row").first().click();
  await expect(page.getByTestId("purchase-summary")).toContainText("em 3x no Nubank");
  await expect(page.getByTestId("amount-input")).toHaveValue("300,00");
  await page.getByTestId("edit-amount-mode-installment").check();
  await expect(page.getByTestId("amount-input")).toHaveValue("100,00");
  await expect(page.getByTestId("edit-installment-total")).toHaveText("Total: R$ 300,00");
  await expectNoViolations(page, "Editar a compra pelo valor da parcela");
});
