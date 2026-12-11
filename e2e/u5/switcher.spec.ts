import { expect, test } from "@playwright/test";
import { currentMonth, secondOrganizer } from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";
import { addTransactions } from "../support/overview";

// AC4.4.1 (BR19.7, NFR9.23): the switcher shows Pessoal and Casa, each with the balance of the
// month, a negative one with "−"; the list works the same while the balances arrive. Since intent
// 261206 (U1) an organizer holds only expenses, so each balance is minus its expenses.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("o seletor mostra o Pessoal e a Casa com o saldo do mês (AC4.4.1)", async ({ page }) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  await secondOrganizer(account.email, "Casa");
  const day = `${currentMonth()}-01`;
  await addTransactions(account.email, "Pessoal", [
    { amountCents: 120_000, category: "Mercado", occurredOn: day },
  ]);
  await addTransactions(account.email, "Casa", [
    { amountCents: 210_000, category: "Moradia", occurredOn: day },
  ]);
  await page.reload();

  await page.getByTestId("organizer-switcher").click();
  await expect(page.getByTestId("organizer-option-Pessoal")).toBeVisible();
  // Intent 261206, U4 (BR7.3): each organizer shows its expenses of the month, read as such.
  await expect(page.getByTestId("organizer-balance-Pessoal")).toHaveText(
    "saídas do mês − R$ 1.200,00",
  );
  await expect(page.getByTestId("organizer-balance-Casa")).toHaveText(
    "saídas do mês − R$ 2.100,00",
  );

  // Choosing Casa still works and makes it the current organizer (AC4.4.2 of U3).
  await page.getByTestId("organizer-option-Casa").click();
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");
  await expect(page.getByTestId("balance-expense")).toHaveText("R$ 2.100,00");
});
