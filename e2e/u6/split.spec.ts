import { expect, test } from "@playwright/test";
import {
  currentMonth,
  openMoreOptions,
  openQuickAdd,
  previousMonth,
  recordAndWait,
} from "../support/ledger";
import {
  addExpense,
  informIncome,
  memberRow,
  monthName,
  openSplit,
  setIncome,
  sharedOrganizer,
  signedInMembers,
} from "../support/income-split";
import { resetAuthAttempts } from "../support/organizers";

// US5.3–US5.6, AC3.4.2 (F2, F3, F5, BR20.7–BR20.11): "Dividida / Individual" in the quick record
// and in the list, the month while someone is missing, the exact shares in cents and the change
// of a past month's income.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("marca a despesa como individual, mostra quem falta e depois as cotas (AC5.3.1, AC5.3.2, AC5.4.1, AC5.5.1, AC5.5.2, AC3.4.2)", async ({
  page,
  browser,
}) => {
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);
  const casa = await sharedOrganizer([ana!.account.email, rafa!.account.email]);
  const month = currentMonth();
  await setIncome(casa, ana!.account.email, month, 600_000);
  await addExpense(casa, ana!.account.email, {
    amountCents: 200_000,
    occurredOn: `${month}-01`,
    splitMode: "split",
    description: "Aluguel",
  });
  await addExpense(casa, rafa!.account.email, {
    amountCents: 120_000,
    occurredOn: `${month}-01`,
    splitMode: "split",
    description: "Mercado do mês",
  });
  await page.reload();
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");

  // AC5.3.1: "Dividida" comes checked in the quick record of Casa; Ana chooses "Individual".
  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("500");
  await page.getByTestId("category-chip-Mercado").click();
  await openMoreOptions(page);
  await expect(page.getByTestId("split-mode-split")).toBeChecked();
  await page.getByTestId("split-mode-individual").check();
  await page.getByTestId("record-description").fill("Presente da Ana");
  await recordAndWait(page);

  // AC3.4.2: each expense shows its mark in the list.
  await expect(
    page.getByTestId("transaction-row").filter({ hasText: "Presente da Ana" }),
  ).toContainText("individual");
  await expect(page.getByTestId("transaction-row").filter({ hasText: "Aluguel" })).toContainText(
    "dividida",
  );

  // AC5.5.1: Rafa has not reported: who is missing, in text, and no share. AC5.3.2: the
  // individual expense is not in the split total.
  await openSplit(page);
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "missing");
  await expect(page.getByTestId("split-missing")).toHaveText(
    `Falta a renda de ${monthName(month)} de Rafa`,
  );
  await expect(page.getByTestId("split-member-share")).toHaveCount(0);
  await expect(page.getByTestId("split-total")).toHaveText("Total dividido: R$ 3.200,00");

  // AC5.5.2, AC5.4.1: Rafa reports R$ 4.000,00 and the shares appear: 60% / 40%.
  await openSplit(rafa!.page);
  await informIncome(rafa!.page, "4000");
  await page.reload();
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "complete");
  const anaRow = memberRow(page, "Ana");
  await expect(anaRow.getByTestId("split-member-proportion")).toHaveText("60,0%");
  await expect(anaRow.getByTestId("split-member-share")).toHaveText("R$ 1.920,00");
  const rafaRow = memberRow(page, "Rafa");
  await expect(rafaRow.getByTestId("split-member-proportion")).toHaveText("40,0%");
  await expect(rafaRow.getByTestId("split-member-share")).toHaveText("R$ 1.280,00");
  await expect(page.getByTestId("split-total")).toHaveText("Total dividido: R$ 3.200,00");
  await expect(page.getByTestId("pending-income")).toHaveCount(0);
  await rafa!.close();
});

test("cotas exatas no centavo e correção da renda de um mês passado (AC5.4.2, AC5.6.1, AC5.6.2)", async ({
  page,
  browser,
}) => {
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);
  const casa = await sharedOrganizer([ana!.account.email, rafa!.account.email]);
  const past = previousMonth();
  await setIncome(casa, ana!.account.email, past, 700_000);
  await setIncome(casa, rafa!.account.email, past, 300_000);
  await addExpense(casa, rafa!.account.email, {
    amountCents: 10_001,
    occurredOn: `${past}-10`,
    splitMode: "split",
  });

  // AC5.4.2: R$ 100,01 split by 70% / 30%: the shares add up to the total and the cent goes to
  // the 70%.
  await openSplit(page, past);
  await expect(page).toHaveURL(new RegExp(`\\?mes=${past}$`));
  await expect(page.getByTestId("split-total")).toHaveText("Total dividido: R$ 100,01");
  await expect(memberRow(page, "Ana").getByTestId("split-member-proportion")).toHaveText("70,0%");
  await expect(memberRow(page, "Ana").getByTestId("split-member-share")).toHaveText("R$ 70,01");
  await expect(memberRow(page, "Rafa").getByTestId("split-member-proportion")).toHaveText("30,0%");
  await expect(memberRow(page, "Rafa").getByTestId("split-member-share")).toHaveText("R$ 30,00");

  // AC5.6.1: changing Ana's income of that past month warns before saving.
  await page.getByTestId("income-open").click();
  await expect(page.getByTestId("amount-input")).toHaveValue("7.000,00");
  await page.getByTestId("amount-input").fill("9000");
  await page.getByTestId("income-save").click();
  await expect(page.getByTestId("income-change-warning")).toHaveText(
    `As cotas de ${monthName(past)} vão mudar`,
  );
  await expect(page.getByTestId("income-save")).toHaveText("Confirmar e salvar");
  await page.getByTestId("income-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Renda salva.");

  // AC5.6.2: recalculated (75% / 25%), still adding up to R$ 100,01.
  await expect(memberRow(page, "Ana").getByTestId("split-member-proportion")).toHaveText("75,0%");
  await expect(memberRow(page, "Ana").getByTestId("split-member-share")).toHaveText("R$ 75,01");
  await expect(memberRow(page, "Rafa").getByTestId("split-member-share")).toHaveText("R$ 25,00");
  await openSplit(rafa!.page, past);
  await expect(memberRow(rafa!.page, "Ana").getByTestId("split-member-share")).toHaveText(
    "R$ 75,01",
  );
  await expect(memberRow(rafa!.page, "Rafa").getByTestId("split-member-share")).toHaveText(
    "R$ 25,00",
  );
  await rafa!.close();
});
