import { expect, test } from "@playwright/test";
import {
  addExpense,
  giveConsent,
  memberRow,
  openSplit,
  setProfileIncome,
  sharedOrganizer,
  signedInMembers,
} from "../support/income-split";
import { currentMonth } from "../support/ledger";
import {
  expectNoViolations,
  freezeMonth,
  monthField,
  monthWord,
  openEntries,
  openMonthDialog,
} from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";

// Intent 261206, U2 (US1.3; F2, F6; BR3.1–BR3.5, BR5.3; AC1.3.6, AC1.3.7): an adjustment of the
// month recalculates the Divisão of that month where it is open, and R4 says so before saving; a
// frozen Divisão does not change and R4 says that too.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("o ajuste do mês recalcula a Divisão aberta, e R4 avisa a congelada (AC1.3.6, AC1.3.7)", async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const month = currentMonth();
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);
  const anaEmail = ana!.account.email;

  // Viagem (only Ana, its month already frozen), then Casa, the organizer she last used.
  const viagem = await sharedOrganizer([anaEmail], "Viagem");
  await giveConsent(viagem, anaEmail);
  await freezeMonth(viagem, anaEmail, month);
  const casa = await sharedOrganizer([anaEmail, rafa!.account.email]);
  await setProfileIncome(casa, anaEmail, month, 600_000);
  await setProfileIncome(casa, rafa!.account.email, month, 400_000);
  await addExpense(casa, rafa!.account.email, {
    amountCents: 100_000,
    occurredOn: `${month}-01`,
    splitMode: "split",
  });

  await openSplit(page);
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "complete");
  await expect(memberRow(page, "Ana").getByTestId("split-member-share")).toHaveText("R$ 600,00");

  // R4 names Casa as recalculated and Viagem as frozen, tied to Salvar (BR5.3).
  await openEntries(page);
  const dialog = await openMonthDialog(page, month);
  const notices = dialog.getByTestId("month-income-notices");
  await expect(notices).toContainText(`A Divisão de ${monthWord(month)} da Casa será recalculada.`);
  await expect(notices).toContainText(
    `A Divisão de ${monthWord(month)} da Viagem está congelada e não muda.`,
  );
  await expect(dialog.getByTestId("month-income-save")).toHaveAttribute(
    "aria-describedby",
    (await notices.getAttribute("id"))!,
  );
  await expectNoViolations(page, "R4 com os avisos");

  // AC1.3.6: R$ 1.000,00 against Rafa's R$ 4.000,00: Ana 20%, Rafa 80%.
  await monthField(page, "Salário").fill("1000");
  await dialog.getByTestId("month-income-save").click();
  await expect(page.getByTestId("toast")).toHaveText(`Entradas de ${monthWord(month)} salvas.`);

  await openSplit(page);
  await expect(memberRow(page, "Ana").getByTestId("split-member-share")).toHaveText("R$ 200,00");
  await expect(memberRow(page, "Rafa").getByTestId("split-member-share")).toHaveText("R$ 800,00");
  await openSplit(rafa!.page);
  await expect(memberRow(rafa!.page, "Rafa").getByTestId("split-member-share")).toHaveText(
    "R$ 800,00",
  );
  // Rafa sees Ana's proportion, never her adjusted income (R$ 1.000,00 is also the split total).
  const anaForRafa = memberRow(rafa!.page, "Ana");
  await expect(anaForRafa.getByTestId("split-member-income")).toHaveText("Renda: informada");
  await expect(anaForRafa.getByTestId("split-member-proportion")).toHaveText("20,0%");
  await expect(anaForRafa).not.toContainText("1.000,00");

  // An adjustment to zero leaves Ana with 0%, and the Divisão still computed (BR3.6, D-01).
  await openEntries(page);
  const again = await openMonthDialog(page, month);
  await monthField(page, "Salário").fill("0");
  await expect(again.getByTestId("month-income-notices")).toContainText(
    `Com renda zero em ${monthWord(month)}, você fica com 0% nas Divisões desse mês.`,
  );
  await again.getByTestId("month-income-save").click();
  await expect(page.getByTestId("toast")).toHaveText(`Entradas de ${monthWord(month)} salvas.`);
  await openSplit(page);
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "complete");
  await expect(memberRow(page, "Ana").getByTestId("split-member-share")).toHaveText("R$ 0,00");
  await expect(memberRow(page, "Rafa").getByTestId("split-member-share")).toHaveText("R$ 1.000,00");
  await rafa!.close();
});
