import { expect, test } from "@playwright/test";
import { currentMonth, previousMonth } from "../support/ledger";
import {
  addExpense,
  memberRow,
  monthName,
  openSplit,
  setIncome,
  sharedOrganizer,
  signedInMembers,
} from "../support/income-split";
import { openMembers, resetAuthAttempts } from "../support/organizers";

// BR20.9, BR20.13 (MembershipEnded): a member leaves through the U3 screen; the closed month
// stays frozen with the stored shares for those who stayed, and the open month goes on with
// today's members.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("um membro sai, e o mês fechado aparece congelado para quem ficou", async ({
  page,
  browser,
}) => {
  const [ana, beto, caio] = await signedInMembers(page, browser, ["Ana", "Beto", "Caio"]);
  const emails = [ana!.account.email, beto!.account.email, caio!.account.email];
  const casa = await sharedOrganizer(emails);
  const past = previousMonth();
  const month = currentMonth();
  // The month before is closed: the three reported. The current one only has Ana's income.
  await setIncome(casa, ana!.account.email, past, 500_000);
  await setIncome(casa, beto!.account.email, past, 300_000);
  await setIncome(casa, caio!.account.email, past, 200_000);
  await setIncome(casa, ana!.account.email, month, 500_000);
  await addExpense(casa, beto!.account.email, {
    amountCents: 100_000,
    occurredOn: `${past}-05`,
    splitMode: "split",
  });

  await openSplit(page, past);
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "complete");
  await expect(memberRow(page, "Caio").getByTestId("split-member-share")).toHaveText("R$ 200,00");

  // Caio leaves Casa on the Members tab (U3).
  await caio!.page.reload();
  await expect(caio!.page.getByTestId("organizer-name")).toHaveText("Casa");
  await openMembers(caio!.page);
  await caio!.page.getByTestId("leave-organizer").click();
  await caio!.page.getByTestId("confirm-dialog-confirm").click();
  await expect(caio!.page.getByTestId("organizer-name")).toHaveText("Pessoal");

  // Ana: the closed month is frozen with the stored shares, Caio without his name and no income.
  await openSplit(page, past);
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "frozen");
  await expect(page.getByTestId("split-frozen")).toHaveText(
    "Divisão guardada quando um membro saiu",
  );
  await expect(page.getByTestId("split-member")).toHaveCount(3);
  await expect(memberRow(page, "ex-membro").getByTestId("split-member-share")).toHaveText(
    "R$ 200,00",
  );
  await expect(memberRow(page, "Ana").getByTestId("split-member-share")).toHaveText("R$ 500,00");
  await expect(page.getByTestId("split-member-income")).toHaveCount(0);
  // BR20.11: the income of a frozen month no longer changes.
  await page.getByTestId("income-open").click();
  await expect(page.getByTestId("income-frozen")).toContainText("não muda mais");
  await page.getByTestId("income-close").click();

  // Beto sees the same frozen month.
  await openSplit(beto!.page, past);
  await expect(beto!.page.getByTestId("split-frozen")).toHaveText(
    "Divisão guardada quando um membro saiu",
  );
  await expect(memberRow(beto!.page, "Beto").getByTestId("split-member-share")).toHaveText(
    "R$ 300,00",
  );

  // The open month was not frozen: today's two members, with Beto missing.
  await openSplit(page);
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "missing");
  await expect(page.getByTestId("split-missing")).toHaveText(
    `Falta a renda de ${monthName(month)} de Beto`,
  );
  await expect(page.getByTestId("split-member")).toHaveCount(2);
  await beto!.close();
  await caio!.close();
});
