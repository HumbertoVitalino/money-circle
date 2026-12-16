import { expect, test } from "@playwright/test";
import { cardIdOf, createCard, openInvoice } from "../support/cards";
import { monthName } from "../support/income-split";
import {
  cardToast,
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
// Work 261209-usability-quick-wins: the card is a chip on the line of "Hoje" (FR6.1) that
// remembers the last choice on the device (FR6.2), and the toast names the invoice of the purchase
// with "Ver fatura", which opens it (FR1.1, FR1.2).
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
  await page.getByTestId("amount-input").fill("80,00");
  // R-03: "Sem cartão" first, nothing remembered yet; FR6.1: the chip shows without Mais opções.
  await expect(page.getByTestId("record-card")).toHaveValue("");
  await expect(page.getByRole("combobox", { name: "Cartão" })).toBeVisible();
  await page.getByTestId("record-card").selectOption({ label: "Nubank" });
  await openMoreOptions(page);
  // The 20th of last month is after the closing on the 10th: this month's invoice (BR3.3).
  // Intent 261215 (FR3.1, FR3.3): "Outra data" on the Quando line, on view.
  await page.getByTestId("record-date").fill(`${before}-20`);
  await expect(page.getByTestId("record-invoice-preview")).toHaveText(
    new RegExp(`Entra na fatura de ${monthName(month)}`),
  );
  await page.getByTestId("record-description").fill("Farmácia");
  await expectNoViolations(page, "Registro com cartão (R9)");
  // A recurring expense never goes on a card (BR3.1): the chip stays at "Sem cartão", disabled.
  await page.getByTestId("record-recurring").check();
  await expect(page.getByTestId("record-card")).toHaveValue("");
  await expect(page.getByTestId("record-card")).toBeDisabled();
  await page.getByTestId("record-recurring").uncheck();
  await expect(page.getByTestId("record-card")).toHaveValue("");
  await page.getByTestId("record-card").selectOption({ label: "Nubank" });
  await page.getByTestId("category-chip-Alimentação").click();
  // FR1.1: the toast names the invoice the purchase went to.
  await recordAndWait(page, cardToast(month));

  // FR1.2: "Ver fatura" opens that invoice; "Desfazer" is in the same toast.
  await expect(page.getByTestId("toast-undo")).toBeVisible();
  await page.getByTestId("toast-invoice").click();
  await expect(page).toHaveURL(new RegExp(`/cartoes/${cardId}/fatura\\?mes=${month}$`));
  await expect(page.getByTestId("invoice-total")).toHaveText("R$ 80,00");
  await expect(page.getByTestId("invoice-item")).toContainText("Farmácia");

  // It counts in this month (BR3.4), not in the month of the date.
  await page.goto(`/inicio?mes=${month}`);
  await expect(page.getByTestId("transaction-row").filter({ hasText: "Farmácia" })).toHaveCount(1);
  await page.goto(`/inicio?mes=${before}`);
  await expect(page.getByTestId("transaction-row").filter({ hasText: "Farmácia" })).toHaveCount(0);

  await openInvoice(page, cardId, before);
  await expect(page.getByTestId("invoice-empty")).toBeVisible();
});

test("o registro rápido abre sem cartão, parcela no cartão escolhido e lembra o cartão", async ({
  page,
}) => {
  const account = await confirmedAccount("Téo");
  await signIn(page, account);
  await createCard(page, "Inter", 31);
  const cardId = await cardIdOf(account.email, "Inter");

  await openLancamentos(page);
  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("300,00");
  await openMoreOptions(page);
  await page.getByTestId("record-installments").check();
  await expect(page.getByTestId("record-card")).toHaveValue("");
  await expect(page.getByTestId("record-button")).toBeDisabled();
  await page.getByTestId("record-card").selectOption({ label: "Inter" });
  await page.getByTestId("installment-count").selectOption("3");
  await expect(page.getByTestId("installment-preview")).toContainText("3 parcelas de R$ 100,00");
  await page.getByTestId("category-chip-Alimentação").click();
  // FR1.1: closing on the 31st, the installments start in this month's invoice.
  await recordAndWait(page, cardToast(currentMonth(), 3));

  // FR6.2: a new quick record opens with the card of the last record on this device.
  await openQuickAdd(page);
  await expect(page.getByTestId("record-card")).toHaveValue(cardId);
  await page.keyboard.press("Escape");

  await openInvoice(page, cardId, currentMonth());
  await expect(page.getByTestId("invoice-total")).toHaveText("R$ 100,00");
  await expect(page.getByTestId("invoice-item")).toContainText("parcela 1 de 3");
});
