import { expect, test } from "@playwright/test";
import {
  addCardExpense,
  answerInPending,
  cardIdOf,
  createCard,
  inviteToCard,
  openInvoice,
} from "../support/cards";
import { sharedOrganizer, signedInMembers } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { openLancamentos, openMembers, resetAuthAttempts } from "../support/organizers";

// Intent 261206, U5 (F6; BR2.6; NFR2.35): when the guest leaves the only organizer she shares with
// the owner, the share ends by itself; she no longer sees the card nor its invoice, and the
// purchases she made stay on the owner's invoice.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("a convidada sai do organizador comum e o compartilhamento termina", async ({
  page,
  browser,
}) => {
  const [rafa, ana] = await signedInMembers(page, browser, ["Rafa", "Ana"]);
  const casa = await sharedOrganizer([rafa!.account.email, ana!.account.email]);
  await createCard(page, "Nubank", 31);
  await inviteToCard(page, "Nubank", "Ana");
  await answerInPending(ana!.page, "Rafa", "Nubank", "accept");
  const cardId = await cardIdOf(rafa!.account.email, "Nubank");
  const month = currentMonth();
  await addCardExpense(casa, ana!.account.email, cardId, {
    amountCents: 12_000,
    occurredOn: `${month}-01`,
    description: "Gás",
  });

  await openLancamentos(ana!.page);
  await expect(ana!.page.getByTestId("organizer-name")).toHaveText("Casa");
  await openMembers(ana!.page);
  await ana!.page.getByTestId("leave-organizer").click();
  await ana!.page.getByTestId("confirm-dialog-confirm").click();
  await expect(ana!.page.getByTestId("organizer-name")).toHaveText("Pessoal");

  await ana!.page.goto("/cartoes");
  await expect(ana!.page.getByTestId("card-row-Nubank")).toHaveCount(0);
  await ana!.page.goto(`/cartoes/${cardId}/fatura?mes=${month}`);
  await expect(ana!.page.getByTestId("invoice-summary")).toHaveCount(0);
  await ana!.close();

  await page.goto("/cartoes");
  await expect(page.getByTestId("card-share-Nubank")).toHaveCount(0);
  await openInvoice(page, cardId, month);
  await expect(page.getByTestId("invoice-total")).toHaveText("R$ 120,00");
  await expect(page.getByTestId("invoice-share")).toHaveCount(0);
  await expect(page.getByTestId("invoice-transfer-open")).toHaveCount(0);
});
