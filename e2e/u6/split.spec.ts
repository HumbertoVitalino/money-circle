import { expect, test } from "@playwright/test";
import {
  currentMonth,
  openMoreOptions,
  openQuickAdd,
  previousMonth,
  recordAndWait,
} from "../support/ledger";
import {
  acceptConsent,
  addExpense,
  addSource,
  memberRow,
  monthName,
  openIncomeSources,
  openSplit,
  setProfileIncome,
  sharedOrganizer,
  signedInMembers,
} from "../support/income-split";
import { resetAuthAttempts } from "../support/organizers";

// US5.3–US5.5, AC3.4.2 (F2, F3, F5, BR20.7, BR20.8, BR20.10): "Dividida / Individual" (since
// intent 261206 U3, "De quem é": Dividida, Só minha, Só de [nome]) in the quick record and in the
// list, the month while someone is missing, and the exact shares in cents. Since
// intent 261206 (U1) the income comes from each person's profile (BR2.1), and changing it only
// moves the months from the change on (BR1.6, AC1.1.4).
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("marca a despesa como só minha, mostra quem falta e depois as cotas (AC5.3.1, AC5.3.2, AC5.4.1, AC5.5.1, AC5.5.2, AC3.4.2)", async ({
  page,
  browser,
}) => {
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);
  const casa = await sharedOrganizer([ana!.account.email, rafa!.account.email]);
  const month = currentMonth();
  await setProfileIncome(casa, ana!.account.email, month, 600_000);
  await addExpense(casa, ana!.account.email, {
    amountCents: 200_000,
    occurredOn: `${month}-01`,
    ownership: "split",
    description: "Aluguel",
  });
  await addExpense(casa, rafa!.account.email, {
    amountCents: 120_000,
    occurredOn: `${month}-01`,
    ownership: "split",
    description: "Mercado do mês",
  });
  await page.reload();
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");

  // AC5.3.1: "Dividida" comes checked in the quick record of Casa; Ana chooses "Só minha" (intent
  // 261206 U3: "De quem é" replaced "Dividida / Individual").
  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("500,00");
  await page.getByTestId("category-chip-Mercado").click();
  await openMoreOptions(page);
  await expect(page.getByTestId("ownership-split")).toBeChecked();
  await page.getByTestId("ownership-author").check();
  await page.getByTestId("record-description").fill("Presente da Ana");
  await recordAndWait(page);

  // AC3.4.2 (U3 BR7.3): "Só minha" shows "Só de Ana" in the list; Dividida, the usual case, has no
  // mark.
  await expect(
    page.getByTestId("transaction-row").filter({ hasText: "Presente da Ana" }),
  ).toContainText("Só de Ana");
  await expect(
    page.getByTestId("transaction-row").filter({ hasText: "Aluguel" }),
  ).not.toContainText("Só de");

  // AC5.5.1: Rafa has no source in the month: who is missing, in text, and no share. AC5.3.2:
  // the individual expense is not in the split total.
  await openSplit(page);
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "missing");
  await expect(page.getByTestId("split-missing")).toHaveText(
    `Falta a renda de Rafa em ${monthName(month)}.`,
  );
  await expect(page.getByTestId("split-member-share")).toHaveCount(0);
  await expect(page.getByTestId("split-total")).toHaveText("Total dividido: R$ 3.200,00");

  // AC5.5.2, AC5.4.1: Rafa has R$ 4.000,00 in his profile and accepts: the shares appear, 60/40.
  await addSource(rafa!.account.email, { startMonth: month, amountCents: 400_000 });
  await openSplit(rafa!.page);
  await acceptConsent(rafa!.page);
  await page.reload();
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "complete");
  const anaRow = memberRow(page, "Ana");
  await expect(anaRow.getByTestId("split-member-proportion")).toHaveText("60,0%");
  await expect(anaRow.getByTestId("split-member-share")).toHaveText("R$ 1.920,00");
  const rafaRow = memberRow(page, "Rafa");
  await expect(rafaRow.getByTestId("split-member-proportion")).toHaveText("40,0%");
  await expect(rafaRow.getByTestId("split-member-share")).toHaveText("R$ 1.280,00");
  await expect(page.getByTestId("split-total")).toHaveText("Total dividido: R$ 3.200,00");
  await rafa!.close();
});

test("cotas exatas no centavo, e mudar a renda no perfil não mexe no mês anterior (AC5.4.2, AC1.1.4)", async ({
  page,
  browser,
}) => {
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);
  const casa = await sharedOrganizer([ana!.account.email, rafa!.account.email]);
  const past = previousMonth();
  const month = currentMonth();
  await setProfileIncome(casa, ana!.account.email, past, 700_000);
  await setProfileIncome(casa, rafa!.account.email, past, 300_000);
  for (const occurredOn of [`${past}-10`, `${month}-01`]) {
    await addExpense(casa, rafa!.account.email, {
      amountCents: 10_001,
      occurredOn,
      ownership: "split",
    });
  }

  // AC5.4.2: R$ 100,01 split by 70% / 30%: the shares add up to the total and the cent goes to
  // the 70%.
  await openSplit(page, past);
  await expect(page).toHaveURL(new RegExp(`\\?mes=${past}$`));
  await expect(page.getByTestId("split-total")).toHaveText("Total dividido: R$ 100,01");
  await expect(memberRow(page, "Ana").getByTestId("split-member-proportion")).toHaveText("70,0%");
  await expect(memberRow(page, "Ana").getByTestId("split-member-share")).toHaveText("R$ 70,01");
  await expect(memberRow(page, "Rafa").getByTestId("split-member-proportion")).toHaveText("30,0%");
  await expect(memberRow(page, "Rafa").getByTestId("split-member-share")).toHaveText("R$ 30,00");

  // AC1.1.4: Ana changes her source from this month on, in Perfil > Rendimentos.
  await openIncomeSources(page);
  await page.getByTestId("income-source-actions-Salário").click();
  await page.getByTestId("income-source-menu-change").click();
  await page.getByTestId("amount-input").fill("9000,00");
  await page.getByTestId("income-source-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Valor alterado a partir deste mês.");

  // The current month is recalculated (75% / 25%), still adding up to R$ 100,01 ...
  await openSplit(rafa!.page);
  await expect(memberRow(rafa!.page, "Ana").getByTestId("split-member-proportion")).toHaveText(
    "75,0%",
  );
  await expect(memberRow(rafa!.page, "Ana").getByTestId("split-member-share")).toHaveText(
    "R$ 75,01",
  );
  await expect(memberRow(rafa!.page, "Rafa").getByTestId("split-member-share")).toHaveText(
    "R$ 25,00",
  );
  // ... and the month before keeps the amount it had.
  await openSplit(rafa!.page, past);
  await expect(memberRow(rafa!.page, "Ana").getByTestId("split-member-share")).toHaveText(
    "R$ 70,01",
  );
  await rafa!.close();
});
