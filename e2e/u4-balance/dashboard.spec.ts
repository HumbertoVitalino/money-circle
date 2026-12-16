import { expect, test } from "@playwright/test";
import { balanceCasa, balanceLine, openPanel, tabUntil } from "../support/balance";
import { addExpense, monthName } from "../support/income-split";
import { currentMonth, previousMonth } from "../support/ledger";
import { expectNoViolations, monthField, monthWord } from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";
import { addTransactions } from "../support/overview";

// Intent 261206, U4 (US3.1, US3.2, US3.3; R1, F4; BR4.1, BR5.1 to BR5.7): the panel shows the
// person's balance, her part by organizer and by category and the month's expenses; the month
// navigation moves every block, never to a future month; [Entradas do mês] changes the income of
// the panel's month, and a change in a past month changes the months after it.
//
// Ana: R$ 10.000,00 of wealth and R$ 6.000,00 a month since the month before; Rafa R$ 4.000,00.
// This month: Rafa's Dividida "Aluguel" of R$ 1.000,00 (60% hers) and her "Feira" of R$ 50,00
// in the Pessoal.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("os blocos, o seletor de mês e Entradas do mês (BR5.1 a BR5.7)", async ({ page, browser }) => {
  const month = currentMonth();
  const past = previousMonth();
  const { ana, rafa, casa } = await balanceCasa(page, browser, { since: past });
  await addExpense(casa, rafa.account.email, {
    amountCents: 100_000,
    occurredOn: `${month}-01`,
    ownership: "split",
    description: "Aluguel",
  });
  await addTransactions(ana.account.email, "Pessoal", [
    { amountCents: 5_000, category: "Mercado", occurredOn: `${month}-01`, description: "Feira" },
  ]);

  // The balance: the month before closed at R$ 16.000,00.
  await openPanel(page);
  await expect(page.getByTestId("person-balance")).toHaveAttribute("data-state", "balance");
  await expect(balanceLine(page, "balance-title")).toHaveText("Saldo do mês");
  await expect(balanceLine(page, "balance-opening")).toContainText("R$ 16.000,00");
  await expect(balanceLine(page, "balance-income")).toContainText("R$ 6.000,00");
  await expect(balanceLine(page, "balance-my-expenses")).toContainText("R$ 650,00");
  await expect(balanceLine(page, "balance-invested")).toContainText("R$ 0,00");
  await expect(balanceLine(page, "balance-redeemed")).toHaveCount(0);
  await expect(balanceLine(page, "balance-closing")).toContainText("R$ 21.350,00");

  // Her part by organizer, the largest first, and the Soma (BR5.2).
  const rows = page.getByTestId("my-share-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Casa");
  await expect(rows.nth(0)).toContainText("R$ 600,00");
  await expect(rows.nth(1)).toContainText("Pessoal");
  await expect(rows.nth(1)).toContainText("R$ 50,00");
  await expect(page.getByTestId("my-share-total")).toContainText("R$ 650,00");

  // By category, her part (BR5.3).
  const bars = page.getByTestId("category-bar");
  await expect(bars).toHaveCount(2);
  await expect(bars.nth(0)).toContainText("Moradia");
  await expect(bars.nth(1)).toContainText("Mercado");

  // The month's expenses with what counts for her (BR5.4).
  const lines = page.getByTestId("panel-lines").getByTestId("month-line");
  await expect(lines).toHaveCount(2);
  await expect(lines.filter({ hasText: "Aluguel" })).toContainText("Dividida, minha parte");
  await expect(lines.filter({ hasText: "Aluguel" })).toContainText("R$ 600,00");
  await expect(page.getByTestId("panel-lines-all")).toHaveAttribute("href", "/painel/gastos");
  await expectNoViolations(page, "Painel (R1)");

  // An organizer line opens it on the same month (R8).
  await page.getByTestId("my-share-open-Casa").click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");

  // The month before, with the keyboard; never a future month (BR5.6).
  await openPanel(page);
  await expect(page.getByTestId("month-next")).toHaveAttribute("aria-disabled", "true");
  await tabUntil(page, "month-previous");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/painel\\?mes=${past}$`));
  await expect(page.getByTestId("month-title")).toContainText(new RegExp(monthName(past), "i"));
  await expect(balanceLine(page, "balance-opening")).toContainText("R$ 10.000,00");
  await expect(balanceLine(page, "balance-my-expenses")).toContainText("R$ 0,00");
  await expect(balanceLine(page, "balance-closing")).toContainText("R$ 16.000,00");
  await expect(page.getByTestId("panel-expenses")).toContainText(
    `Nenhum gasto em ${monthName(past)}`,
  );

  // [Entradas do mês] opens R4 on the panel's month (BR5.7); the month before goes to R$ 7.000,00.
  await balanceLine(page, "balance-income-open").click();
  const dialog = page.getByRole("dialog", { name: `Entradas de ${monthWord(past)}` });
  await expect(dialog).toBeVisible();
  await expectNoViolations(page, "Entradas do mês no painel (R4)");
  await monthField(page, "Salário").fill("7000");
  await dialog.getByTestId("month-income-save").click();
  await expect(page.getByTestId("toast")).toHaveText(`Entradas de ${monthWord(past)} salvas.`);
  await expect(dialog).toBeHidden();
  await expect(balanceLine(page, "balance-income")).toContainText("R$ 7.000,00");
  await expect(balanceLine(page, "balance-closing")).toContainText("R$ 17.000,00");

  // US3.2: the current month starts from the new closing.
  await page.getByTestId("month-next").click();
  await expect(page).toHaveURL(/\/painel$/);
  await expect(balanceLine(page, "balance-opening")).toContainText("R$ 17.000,00");
  await expect(balanceLine(page, "balance-closing")).toContainText("R$ 22.350,00");
  await rafa.close();
});
