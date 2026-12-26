import { expect, test } from "@playwright/test";
import { balanceCasa, balanceLine, openPanel } from "../support/balance";
import { addExpense, monthName } from "../support/income-split";
import { currentMonth, previousMonth } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { openMembers, resetAuthAttempts, withAdmin } from "../support/organizers";

// Intent 261206, U4 (US3.1, US7.1; BR3.3, BR4.3, BR5.4; NFR2.24): Rafa leaves Casa. His balance
// keeps Casa's months up to his exit, without the organizer's name: the month before, frozen when
// he left, with his stored quota; the month of the exit, whose Divisão did not close, as partial.
// He no longer opens Casa from the panel.
//
// Both since the month before; Ana's Dividida "Aluguel" of R$ 1.000,00 in the month before (40%
// Rafa's) and "Luz" of R$ 500,00 this month, whose Divisão waits for Ana's income.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("sair e ver os meses até a saída (BR3.3)", async ({ page, browser }) => {
  const month = currentMonth();
  const past = previousMonth();
  const { ana, rafa, casa } = await balanceCasa(page, browser, { since: past });
  await addExpense(casa, ana.account.email, {
    amountCents: 100_000,
    occurredOn: `${past}-05`,
    ownership: "split",
    description: "Aluguel",
  });
  await addExpense(casa, ana.account.email, {
    amountCents: 50_000,
    occurredOn: `${month}-01`,
    ownership: "split",
    description: "Luz",
  });
  // Ana's salary ended with the month before, so this month's Divisão waits for her income and
  // the exit cannot freeze it (only months whose Divisão is ready are frozen at an exit).
  await withAdmin(
    (sql) => sql`update app.income_source s set end_month = ${`${past}-01`}::date
                 from app.user_profile p
                 where p.person_id = s.person_id and p.email = ${ana.account.email}`,
  );

  // Before leaving, Casa is his like any other organizer.
  const rafaPage = rafa.page;
  await openPanel(rafaPage, past);
  await expect(balanceLine(rafaPage, "balance-my-expenses")).toContainText("R$ 400,00");

  // Rafa leaves Casa on the Members tab (U3).
  await rafaPage.goto("/inicio");
  await expect(rafaPage.getByTestId("organizer-name")).toHaveText("Casa");
  await openMembers(rafaPage);
  await rafaPage.getByTestId("leave-organizer").click();
  await rafaPage.getByTestId("confirm-dialog-confirm").click();
  await expect(rafaPage.getByTestId("organizer-name")).toHaveText("Pessoal");

  // The month before: frozen at his exit, with his quota, in a line that never names Casa.
  await openPanel(rafaPage, past);
  await expect(balanceLine(rafaPage, "balance-title")).toHaveText("Saldo do mês");
  await expect(balanceLine(rafaPage, "balance-my-expenses")).toContainText("R$ 400,00");
  await expect(balanceLine(rafaPage, "balance-closing")).toContainText("R$ 13.600,00");
  const left = rafaPage.getByTestId("my-share-row").filter({ hasText: "você saiu" });
  await expect(left).toHaveCount(1);
  await expect(left).toContainText("Organizador que você deixou (você saiu)");
  await expect(left).toContainText("R$ 400,00");
  await expect(left.getByRole("button")).toHaveCount(0);
  await expect(rafaPage.getByTestId("my-share-list")).not.toContainText("Casa");
  await expectNoViolations(rafaPage, "Painel com organizador deixado (R1)");

  // The month's list keeps one summary line for it (BR5.4).
  await rafaPage.goto(`/painel/gastos?mes=${past}`);
  const lines = rafaPage.getByTestId("month-lines").getByTestId("month-line");
  await expect(lines).toHaveCount(1);
  await expect(lines.first()).toContainText("Organizador que você deixou");
  await expect(lines.first()).toContainText("você saiu deste organizador: minha parte");
  await expect(rafaPage.getByTestId("month-lines")).not.toContainText("Aluguel");

  // The month of the exit: its Divisão did not close before he left, so it is partial (BR4.3).
  await openPanel(rafaPage);
  await expect(balanceLine(rafaPage, "balance-title")).toHaveText("Saldo do mês (parcial)");
  await expect(balanceLine(rafaPage, "balance-partial")).toContainText(
    `A Divisão de um organizador que você deixou de ${monthName(month)} não fechou antes da sua saída.`,
  );
  await expect(balanceLine(rafaPage, "balance-opening")).toContainText("R$ 13.600,00");
  await expect(rafaPage.getByTestId("my-share-list")).not.toContainText("Casa");

  // Ana still sees Casa with her own part.
  await openPanel(page, past);
  await expect(balanceLine(page, "balance-my-expenses")).toContainText("R$ 600,00");
  await rafa.close();
});
