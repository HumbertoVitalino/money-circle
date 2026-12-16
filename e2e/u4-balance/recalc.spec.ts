import { expect, test } from "@playwright/test";
import { balanceCasa, balanceLine, openPanel } from "../support/balance";
import { addExpense } from "../support/income-split";
import { currentMonth, previousMonth } from "../support/ledger";
import { resetAuthAttempts } from "../support/organizers";

// Intent 261206, U4 (US3.2; NFR9.1; ADR-012): Rafa changes a Dividida expense and Ana sees her new
// balance on the next read, with no stale number: the month summary stored when Ana read the panel
// is invalidated by the same command that changed the expense, from the changed month on.
//
// Both since the month before; Rafa's Dividida "Aluguel" of R$ 1.000,00 in the month before and
// "Luz" of R$ 500,00 this month, 60% Ana's.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("Rafa muda um gasto Dividido e Ana vê o saldo novo (NFR9.1)", async ({ page, browser }) => {
  const month = currentMonth();
  const past = previousMonth();
  const { rafa, casa } = await balanceCasa(page, browser, { since: past });
  const rent = await addExpense(casa, rafa.account.email, {
    amountCents: 100_000,
    occurredOn: `${past}-05`,
    ownership: "split",
    description: "Aluguel",
  });
  const power = await addExpense(casa, rafa.account.email, {
    amountCents: 50_000,
    occurredOn: `${month}-01`,
    ownership: "split",
    description: "Luz",
  });

  // Ana reads both months, which stores the month before in her summary.
  await openPanel(page, past);
  await expect(balanceLine(page, "balance-closing")).toContainText("R$ 15.400,00");
  await openPanel(page);
  await expect(balanceLine(page, "balance-opening")).toContainText("R$ 15.400,00");
  await expect(balanceLine(page, "balance-my-expenses")).toContainText("R$ 300,00");
  await expect(balanceLine(page, "balance-closing")).toContainText("R$ 21.100,00");

  // Rafa changes this month's expense on its edit screen.
  await rafa.page.goto(`/lancamentos/${power}`);
  await expect(rafa.page.getByTestId("edit-screen")).toBeVisible();
  await rafa.page.getByTestId("amount-input").fill("800,00");
  await rafa.page.getByTestId("edit-save").click();
  await expect(rafa.page).toHaveURL(/\/inicio$/);

  await page.reload();
  await expect(balanceLine(page, "balance-my-expenses")).toContainText("R$ 480,00");
  await expect(balanceLine(page, "balance-closing")).toContainText("R$ 20.920,00");

  // And the month before: the change goes on to every month after it (US3.2).
  await rafa.page.goto(`/lancamentos/${rent}`);
  await expect(rafa.page.getByTestId("edit-screen")).toBeVisible();
  await rafa.page.getByTestId("amount-input").fill("2000,00");
  await rafa.page.getByTestId("edit-save").click();
  await expect(rafa.page).toHaveURL(/\/inicio$/);

  await page.reload();
  await expect(balanceLine(page, "balance-opening")).toContainText("R$ 14.800,00");
  await expect(balanceLine(page, "balance-closing")).toContainText("R$ 20.320,00");
  await openPanel(page, past);
  await expect(balanceLine(page, "balance-my-expenses")).toContainText("R$ 1.200,00");
  await expect(balanceLine(page, "balance-closing")).toContainText("R$ 14.800,00");
  await rafa.close();
});
