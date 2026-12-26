import { expect, test } from "@playwright/test";
import { balanceLine, openPanel, setStartingWealth } from "../support/balance";
import {
  addCardExpense,
  answerInPending,
  cardIdOf,
  createCard,
  inviteToCard,
  openInvoice,
  personalOf,
} from "../support/cards";
import { sharedOrganizer, signedInMembers } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";

// Intent 261206, U5 (R12; F11, F12; BR4.5, BR5.1 to BR5.4, BR6.3 to BR6.6, BR7.1, BR7.2): the
// owner records a payment, the guest a transfer; the situation goes to "paga em parte"; a payment
// past the total is recorded with its warning; each deletes only her own; neither changes the
// balance of the panel.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("pagamento e repasse mudam a fatura e não mudam o saldo", async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const [rafa, ana] = await signedInMembers(page, browser, ["Rafa", "Ana"]);
  const casa = await sharedOrganizer([rafa!.account.email, ana!.account.email]);
  await setStartingWealth(rafa!.account.email, 1_000_000);
  await createCard(page, "Nubank", 31);
  await inviteToCard(page, "Nubank", "Ana");
  await answerInPending(ana!.page, "Rafa", "Nubank", "accept");
  const cardId = await cardIdOf(rafa!.account.email, "Nubank");
  const month = currentMonth();
  await addCardExpense(casa, rafa!.account.email, cardId, {
    amountCents: 40_000,
    occurredOn: `${month}-01`,
    description: "Mercado",
  });
  // Her own purchase gives Ana a part to transfer whatever the split of Casa is (BR6.1): neither
  // has an income here, so her part of Casa alone may be zero.
  await addCardExpense(await personalOf(ana!.account.email), ana!.account.email, cardId, {
    amountCents: 5_000,
    occurredOn: `${month}-01`,
    description: "Farmácia",
    ownership: "author",
  });

  await openPanel(page);
  const before = await balanceLine(page, "balance-closing").textContent();

  // The owner pays part of it.
  await openInvoice(page, cardId, month);
  await page.getByTestId("invoice-pay-open").click();
  await expect(page.getByTestId("invoice-no-interest")).toBeVisible();
  await expectNoViolations(page, "Registrar pagamento (F11)");
  await page.getByLabel("Valor do pagamento em reais").fill("100,00");
  await page.getByTestId("invoice-payment-submit").click();
  await expect(page.getByTestId("toast")).toHaveText("Pagamento registrado.");
  await expect(page.getByTestId("invoice-status")).toContainText("Situação: paga em parte");
  await expect(page.getByTestId("invoice-paid")).toHaveText("R$ 100,00");
  await expect(page.getByTestId("invoice-left-to-pay")).toHaveText("R$ 350,00");

  // Past the total: recorded, with the warning (BR5.2).
  await page.getByTestId("invoice-pay-open").click();
  await page.getByLabel("Valor do pagamento em reais").fill("400,00");
  await page.getByTestId("invoice-payment-submit").click();
  await expect(page.getByTestId("toast")).toHaveText("O pagamento passa do total em R$ 50,00");
  await expect(page.getByTestId("invoice-status")).toContainText("Situação: paga");
  await expect(page.getByTestId("invoice-left-to-pay")).toHaveText("R$ 0,00");

  // The guest transfers; she cannot delete the owner's payments.
  await openInvoice(ana!.page, cardId, month);
  await expect(ana!.page.getByTestId("invoice-payment-delete")).toHaveCount(0);
  await ana!.page.getByTestId("invoice-transfer-open").click();
  await ana!.page.getByLabel("Valor do repasse em reais").fill("50,00");
  await ana!.page.getByTestId("invoice-transfer-submit").click();
  await expect(ana!.page.getByTestId("toast")).toHaveText("Repasse registrado.");
  await expect(ana!.page.getByTestId("invoice-transferred")).toHaveText("R$ 50,00");
  await expect(ana!.page.getByTestId("invoice-transfers")).toContainText("você");

  // The owner sees it and cannot delete it; she deletes her last payment.
  await page.reload();
  await expect(page.getByTestId("invoice-transfers")).toContainText("Ana");
  await expect(page.getByTestId("invoice-transfer-delete")).toHaveCount(0);
  await page.getByTestId("invoice-payment-delete").last().click();
  await expect(page.getByTestId("toast")).toHaveText("Pagamento apagado.");

  // The guest deletes her transfer.
  await ana!.page.getByTestId("invoice-transfer-delete").click();
  await expect(ana!.page.getByTestId("toast")).toHaveText("Repasse apagado.");
  await expect(ana!.page.getByTestId("invoice-transfers")).toHaveCount(0);
  await ana!.close();

  // The balance of the panel did not change (BR7.1, BR7.2).
  await openPanel(page);
  await expect(balanceLine(page, "balance-closing")).toHaveText(before ?? "");
});
