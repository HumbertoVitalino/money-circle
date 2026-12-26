import { expect, test } from "@playwright/test";
import { balanceCasa, openPanel } from "../support/balance";
import { addExpense } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";

// Intent 261206, U4 (US3.5; R8, F9; BR7.1 to BR7.4): the top of an organizer shows only its
// "Saídas do mês" and, in a shared organizer, "Minha parte", never "entradas menos gastos"; the
// pending and refused expenses stay out of the total, and a line says how much. While the
// Divisão waits, "Minha parte (parcial)" says her quota has not come in yet.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("saídas, minha parte e o que ficou fora (BR7.1 a BR7.4)", async ({ page, browser }) => {
  const month = currentMonth();
  const { ana, rafa, casa } = await balanceCasa(page, browser);
  await addExpense(casa, rafa.account.email, {
    amountCents: 100_000,
    occurredOn: `${month}-01`,
    ownership: "split",
    description: "Aluguel",
  });
  await addExpense(casa, rafa.account.email, {
    amountCents: 30_000,
    occurredOn: `${month}-01`,
    ownership: "author",
    description: "Tênis",
  });
  await addExpense(casa, rafa.account.email, {
    amountCents: 20_000,
    occurredOn: `${month}-02`,
    ownership: { owner: ana.account.email },
    description: "Presente",
  });

  await page.goto("/inicio");
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");
  const card = page.getByRole("region", { name: /^Resumo de / });
  await expect(card.getByTestId("balance-expense")).toHaveText("R$ 1.300,00");
  await expect(card.getByTestId("balance-my-share-label")).toHaveText("Minha parte");
  await expect(card.getByTestId("balance-my-share")).toHaveText("R$ 600,00");
  await expect(card.getByTestId("balance-outside")).toHaveText(
    "R$ 200,00 aguardando confirmação ou recusados, fora do total",
  );
  await expect(card.getByTestId("balance-amount")).toHaveCount(0);
  await expect(card.getByTestId("balance-my-share-partial")).toHaveCount(0);
  await expectNoViolations(page, "Topo do organizador (R8)");

  // The same top in the Resumo.
  await page.getByTestId("tab-summary").click();
  await expect(page).toHaveURL(/\/resumo/);
  await expect(page.getByTestId("balance-expense")).toHaveText("R$ 1.300,00");
  await expect(page.getByTestId("balance-my-share")).toHaveText("R$ 600,00");

  // The Pessoal shows only its expenses (BR7.2).
  await page.getByTestId("organizer-switcher").click();
  await page.getByTestId("organizer-option-Pessoal").click();
  await expect(page.getByTestId("organizer-name")).toHaveText("Pessoal");
  await expect(page.getByTestId("balance-empty")).toHaveText("Nenhum gasto neste mês");
  await expect(page.getByTestId("balance-my-share")).toHaveCount(0);
  await rafa.close();
});

test("Minha parte (parcial) enquanto a Divisão espera (BR7.1, BR4.3)", async ({
  page,
  browser,
}) => {
  const month = currentMonth();
  // Rafa never gave his consent in Casa: the Divisão of the month waits.
  const { rafa, casa } = await balanceCasa(page, browser, { rafaConsent: false });
  await addExpense(casa, rafa.account.email, {
    amountCents: 100_000,
    occurredOn: `${month}-01`,
    ownership: "split",
    description: "Aluguel",
  });

  await page.goto("/inicio");
  const card = page.getByRole("region", { name: /^Resumo de / });
  await expect(card.getByTestId("balance-expense")).toHaveText("R$ 1.000,00");
  await expect(card.getByTestId("balance-my-share-label")).toHaveText("Minha parte (parcial)");
  await expect(card.getByTestId("balance-my-share-partial")).toHaveText(
    "Sua cota nos gastos divididos ainda não entrou.",
  );

  // The panel says the same, in its title and in a line naming Casa (BR4.3).
  await openPanel(page);
  await expect(page.getByTestId("balance-title")).toHaveText("Saldo do mês (parcial)");
  await expect(page.getByTestId("balance-partial")).toContainText("A Divisão de Casa espera");
  await rafa.close();
});
