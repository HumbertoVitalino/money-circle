import { expect, test } from "@playwright/test";
import { cardIdOf, createCard, openInvoice } from "../support/cards";
import { monthName } from "../support/income-split";
import {
  currentMonth,
  openMoreOptions,
  openQuickAdd,
  previousMonth,
  recordAndWait,
} from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import {
  confirmedAccount,
  openLancamentos,
  resetAuthAttempts,
  signIn,
} from "../support/organizers";

// Intent 261206, U5 (R9; F7, F8; BR3.1 to BR3.4; R-03): the quick record opens without a card; a
// purchase without installments on the card shows the invoice it goes to; one after the closing
// day goes to the next month's invoice and counts in that month; installments on the card too.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("compra à vista depois do fechamento entra na fatura do mês seguinte", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const account = await confirmedAccount("Lia");
  await signIn(page, account);
  await createCard(page, "Nubank", 10);
  const cardId = await cardIdOf(account.email, "Nubank");
  const month = currentMonth();
  const before = previousMonth();

  await openLancamentos(page);
  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("80");
  await openMoreOptions(page);
  // R-03: always "Sem cartão" first.
  await expect(page.getByTestId("record-card")).toHaveValue("");
  await page.getByTestId("record-card").selectOption({ label: "Nubank" });
  // The 20th of last month is after the closing on the 10th: this month's invoice (BR3.3).
  await page.getByTestId("quick-add-context").click();
  await page.getByTestId("record-date").fill(`${before}-20`);
  await expect(page.getByTestId("record-invoice-preview")).toHaveText(
    new RegExp(`Entra na fatura de ${monthName(month)}`),
  );
  await page.getByTestId("record-description").fill("Farmácia");
  await expectNoViolations(page, "Registro com cartão (R9)");
  // A recurring expense never goes on a card (BR3.1).
  await page.getByTestId("record-recurring").check();
  await expect(page.getByTestId("record-card")).toHaveCount(0);
  await page.getByTestId("record-recurring").uncheck();
  await expect(page.getByTestId("record-card")).toHaveValue("");
  await page.getByTestId("record-card").selectOption({ label: "Nubank" });
  await page.getByTestId("category-chip-Alimentação").click();
  await recordAndWait(page);

  // It counts in this month (BR3.4), not in the month of the date.
  await page.goto(`/inicio?mes=${month}`);
  await expect(page.getByTestId("transaction-row").filter({ hasText: "Farmácia" })).toHaveCount(1);
  await page.goto(`/inicio?mes=${before}`);
  await expect(page.getByTestId("transaction-row").filter({ hasText: "Farmácia" })).toHaveCount(0);

  await openInvoice(page, cardId, month);
  await expect(page.getByTestId("invoice-total")).toHaveText("R$ 80,00");
  await expect(page.getByTestId("invoice-item")).toContainText("Farmácia");
  await openInvoice(page, cardId, before);
  await expect(page.getByTestId("invoice-empty")).toBeVisible();
});

test("o registro rápido abre sem cartão e parcela no cartão escolhido", async ({ page }) => {
  const account = await confirmedAccount("Téo");
  await signIn(page, account);
  await createCard(page, "Inter", 31);
  const cardId = await cardIdOf(account.email, "Inter");

  await openLancamentos(page);
  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("300");
  await openMoreOptions(page);
  await page.getByTestId("record-installments").check();
  await expect(page.getByTestId("record-card")).toHaveValue("");
  await expect(page.getByTestId("record-button")).toBeDisabled();
  await page.getByTestId("record-card").selectOption({ label: "Inter" });
  await page.getByTestId("installment-count").selectOption("3");
  await expect(page.getByTestId("installment-preview")).toContainText("3 parcelas de R$ 100,00");
  await page.getByTestId("category-chip-Alimentação").click();
  await recordAndWait(page);

  // A new quick record opens without a card again.
  await openQuickAdd(page);
  await openMoreOptions(page);
  await expect(page.getByTestId("record-card")).toHaveValue("");
  await page.keyboard.press("Escape");

  await openInvoice(page, cardId, currentMonth());
  await expect(page.getByTestId("invoice-total")).toHaveText("R$ 100,00");
  await expect(page.getByTestId("invoice-item")).toContainText("parcela 1 de 3");
});
