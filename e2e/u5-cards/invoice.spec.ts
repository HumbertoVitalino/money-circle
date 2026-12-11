import { expect, test } from "@playwright/test";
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

// Intent 261206, U5 (R12; F10; BR4.1 to BR4.6, BR6.1): the invoice seen by the owner and by the
// guest. Each sees the purchases of the organizers she is in, in detail, and one summed line for
// the rest: the owner sees "Pessoal de Ana (somado)", never its detail; the guest never sees the
// owner's Pessoal. Both see the same total; only the owner has [Registrar pagamento].
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("a fatura dos dois lados, com a linha somada", async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const [rafa, ana] = await signedInMembers(page, browser, ["Rafa", "Ana"]);
  const casa = await sharedOrganizer([rafa!.account.email, ana!.account.email]);
  await createCard(page, "Nubank", 31);
  await inviteToCard(page, "Nubank", "Ana");
  await answerInPending(ana!.page, "Rafa", "Nubank", "accept");
  const cardId = await cardIdOf(rafa!.account.email, "Nubank");
  const month = currentMonth();

  await addCardExpense(casa, rafa!.account.email, cardId, {
    amountCents: 30_000,
    occurredOn: `${month}-01`,
    description: "Mercado da casa",
  });
  await addCardExpense(await personalOf(ana!.account.email), ana!.account.email, cardId, {
    amountCents: 4_500,
    occurredOn: `${month}-01`,
    description: "Presente secreto",
    ownership: "author",
  });
  await addCardExpense(await personalOf(rafa!.account.email), rafa!.account.email, cardId, {
    amountCents: 2_000,
    occurredOn: `${month}-01`,
    description: "Livro do Rafa",
    ownership: "author",
  });

  // The owner.
  await openInvoice(page, cardId, month);
  await expect(page.getByTestId("invoice-total")).toHaveText("R$ 365,00");
  await expect(page.getByTestId("invoice-items")).toContainText("Mercado da casa");
  await expect(page.getByTestId("invoice-items")).toContainText("Livro do Rafa");
  await expect(page.getByTestId("invoice-items")).not.toContainText("Presente secreto");
  await expect(page.getByTestId("invoice-summed")).toContainText("Pessoal de Ana (somado)");
  await expect(page.getByTestId("invoice-summed")).toContainText("R$ 45,00");
  await expect(page.getByTestId("invoice-pay-open")).toBeVisible();
  await expect(page.getByTestId("invoice-share")).toBeVisible();
  await expectNoViolations(page, "Fatura do dono (R12)");

  // The guest.
  await openInvoice(ana!.page, cardId, month);
  await expect(ana!.page.getByTestId("invoice-total")).toHaveText("R$ 365,00");
  await expect(ana!.page.getByTestId("invoice-items")).toContainText("Mercado da casa");
  await expect(ana!.page.getByTestId("invoice-items")).toContainText("Presente secreto");
  await expect(ana!.page.getByTestId("invoice-items")).not.toContainText("Livro do Rafa");
  await expect(ana!.page.getByTestId("invoice-summed")).toContainText(
    "Outras compras do cartão (somado)",
  );
  await expect(ana!.page.getByTestId("invoice-summed")).toContainText("R$ 20,00");
  await expect(ana!.page.getByTestId("invoice-pay-open")).toHaveCount(0);
  await expect(ana!.page.getByTestId("invoice-transfer-open")).toBeVisible();
  await expectNoViolations(ana!.page, "Fatura da convidada (R12)");

  // "<" and ">" change the month of the address.
  await ana!.page.getByTestId("month-previous").click();
  await expect(ana!.page).toHaveURL(/fatura\?mes=\d{4}-\d{2}$/);
  await expect(ana!.page.getByTestId("invoice-month")).not.toHaveAttribute("data-month", month);
  await expect(ana!.page.getByTestId("invoice-empty")).toBeVisible();

  // A person outside the share does not find the invoice.
  await ana!.page.goto(`/cartoes/${crypto.randomUUID()}/fatura?mes=${month}`);
  await expect(ana!.page.getByTestId("invoice-summary")).toHaveCount(0);
  await ana!.close();
});
