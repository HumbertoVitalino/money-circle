import { expect, test } from "@playwright/test";
import { openPanel, setStartingWealth } from "../support/balance";
import { answerInPending, createCard, inviteToCard } from "../support/cards";
import { sharedOrganizer, signedInMembers } from "../support/income-split";
import { expectNoViolations } from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";

// Intent 261206, U5 (R10, R11, Pendências; F4 to F6; BR2.1 to BR2.5): the owner invites whoever
// shares an organizer with her; the invitation reaches the guest's Pendências; she accepts or
// refuses; the owner cancels a waiting one; the guest leaves.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("convida, aceita em Pendências, a convidada vê o cartão e sai dele", async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const [rafa, ana, caio] = await signedInMembers(page, browser, ["Rafa", "Ana", "Caio"]);
  await sharedOrganizer([rafa!.account.email, ana!.account.email]);

  await createCard(page, "Nubank", 25);
  await page.getByTestId("card-share-open-Nubank").click();
  // Only who shares an organizer with Rafa, with the organizer's name, never an email.
  const guests = page.getByTestId("share-guests");
  await expect(guests).toContainText("Ana");
  await expect(guests).toContainText("Casa");
  await expect(guests).not.toContainText("Caio");
  await expect(guests).not.toContainText("@");
  await expectNoViolations(page, "Compartilhar cartão (R11)");
  await page.getByTestId("share-close").click();
  await inviteToCard(page, "Nubank", "Ana");

  // Caio has no invitation; Ana has it in Pendências and in the panel block.
  await caio!.page.goto("/pendencias");
  await expect(caio!.page.getByTestId("pending-card-invite")).toHaveCount(0);
  await caio!.close();
  await setStartingWealth(ana!.account.email, 100_000);
  await openPanel(ana!.page);
  await expect(ana!.page.getByTestId("panel-pending")).toContainText("1 convite para um cartão");
  await ana!.page.goto("/pendencias");
  await expectNoViolations(ana!.page, "Pendências com convite (F5)");
  await answerInPending(ana!.page, "Rafa", "Nubank", "accept");

  await ana!.page.goto("/cartoes");
  const shared = ana!.page.getByTestId("card-row-Nubank");
  await expect(shared).toContainText("Nubank (de Rafa)");
  await expect(ana!.page.getByTestId("card-edit-Nubank")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("card-share-Nubank")).toHaveText("compartilhado com Ana");

  // Ana leaves the card.
  await ana!.page.getByTestId("card-leave-Nubank").click();
  await ana!.page.getByTestId("card-leave-confirm-confirm").click();
  await expect(ana!.page.getByTestId("toast")).toHaveText("Você saiu do cartão.");
  await expect(ana!.page.getByTestId("card-row-Nubank")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("card-share-Nubank")).toHaveCount(0);
  await ana!.close();
});

test("a convidada recusa; o dono cancela um convite e para de compartilhar", async ({
  page,
  browser,
}) => {
  const [rafa, ana] = await signedInMembers(page, browser, ["Rafa", "Ana"]);
  await sharedOrganizer([rafa!.account.email, ana!.account.email]);
  await createCard(page, "Inter", 10);

  await inviteToCard(page, "Inter", "Ana");
  await answerInPending(ana!.page, "Rafa", "Inter", "refuse");
  await ana!.page.goto("/cartoes");
  await expect(ana!.page.getByTestId("card-row-Inter")).toHaveCount(0);

  // A new invitation, cancelled before the answer.
  await inviteToCard(page, "Inter", "Ana");
  await page.getByTestId("card-share-open-Inter").click();
  await page.getByTestId("share-cancel-invite").click();
  await expect(page.getByTestId("toast")).toHaveText("Convite cancelado.");
  await ana!.page.goto("/pendencias");
  await expect(ana!.page.getByTestId("pending-card-invite")).toHaveCount(0);

  // Invited again and accepted, then the owner stops sharing.
  await inviteToCard(page, "Inter", "Ana");
  await answerInPending(ana!.page, "Rafa", "Inter", "accept");
  await page.reload();
  await page.getByTestId("card-share-open-Inter").click();
  await page.getByTestId("share-end").click();
  await expect(page.getByTestId("share-end-confirm-impact")).toContainText(
    "As compras já lançadas continuam na fatura.",
  );
  await page.getByTestId("share-end-confirm-confirm").click();
  await expect(page.getByTestId("toast")).toHaveText("Compartilhamento encerrado.");
  await ana!.page.goto("/cartoes");
  await expect(ana!.page.getByTestId("card-row-Inter")).toHaveCount(0);
  await ana!.close();
});
