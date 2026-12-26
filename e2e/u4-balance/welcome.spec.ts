import { expect, test } from "@playwright/test";
import { acceptOnBeforeYouStart } from "../support/account";
import { submitSignIn } from "../support/account-flows";
import { tabUntil } from "../support/balance";
import { addSource } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts } from "../support/organizers";

// Intent 261206, U4 (US1.4; F1, F2; BR2.1 to BR2.4): after the acceptance of the legal texts, a
// person without any income source, starting wealth or "Fazer depois" lands on the welcome (R2).
// "Fazer depois" is written once and leads to the panel in its empty state; with a source and no
// wealth, the panel asks for the wealth. Intent 261220: the welcome became the guided steps, with the
// greeting, "Fazer depois" and the way to the income of before.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("aceite, boas-vindas e Fazer depois levam ao painel vazio (BR2.1 a BR2.4)", async ({
  page,
}) => {
  const account = await confirmedAccount("Ana");
  // BR2.2: the acceptance comes first, then the welcome.
  await submitSignIn(page, account, /\/antes-de-comecar$/);
  await acceptOnBeforeYouStart(page);
  await expect(page).toHaveURL(/\/boas-vindas$/);
  // Work 261209-usability-quick-wins (FR4.1): a text for whoever just arrived, in the tone of the
  // Aconchego identity (intent 261214, FR13.1); the question is the title (intent 261220, FR1.2).
  await expect(page.getByTestId("guided-welcome")).toHaveText("Que bom ter você aqui!");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Como você vai usar?");
  await expect(page.getByTestId("guided-steps")).not.toContainText("Agora sua renda");
  // FR2.3: no bottom navigation bar on the welcome.
  await expect(page.getByTestId("bottom-nav")).toHaveCount(0);
  await expect(page.getByTestId("usage-solo")).toBeEnabled();
  await expectNoViolations(page, "Boas-vindas (R2)");

  // "Fazer depois" with the keyboard.
  await tabUntil(page, "guided-defer");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/painel$/);
  const balance = page.getByTestId("person-balance");
  await expect(balance).toHaveAttribute("data-state", "start");
  await expect(balance.getByTestId("balance-empty-text")).toHaveText(
    "Informe seus rendimentos e seu patrimônio para ver o saldo do mês",
  );
  await expect(balance.getByTestId("balance-start")).toHaveAttribute("href", "/boas-vindas");
  // Nothing of slice 1 to show yet: no pending block and empty expenses.
  await expect(page.getByTestId("panel-pending")).toHaveCount(0);
  await expect(page.getByTestId("panel-expenses")).toContainText("Nenhum gasto em");
  await expectNoViolations(page, "Painel vazio (R1)");

  // BR2.3: once only; the next sign-in goes straight to the panel.
  await page.context().clearCookies();
  await submitSignIn(page, account, /\/painel$/);
  await expect(page.getByTestId("person-balance")).toHaveAttribute("data-state", "start");
  // [Começar] still opens the welcome when she wants it.
  await page.getByTestId("balance-start").click();
  await expect(page).toHaveURL(/\/boas-vindas$/);
});

test("a renda é informada nos passos; com uma fonte o painel pede o patrimônio (BR2.4)", async ({
  page,
}) => {
  const account = await confirmedAccount("Bia");
  await submitSignIn(page, account, /\/antes-de-comecar$/);
  await acceptOnBeforeYouStart(page);
  await expect(page).toHaveURL(/\/boas-vindas$/);
  // Intent 261220 (FR1.4): the source is informed without leaving the steps.
  await page.getByTestId("usage-solo").click();
  await page.getByTestId("guided-income").click();
  await expect(page.getByTestId("income-source-dialog")).toBeVisible();
  await page.getByTestId("income-source-cancel").click();
  await expect(page.getByTestId("guided-income")).toBeFocused();

  // With a source, the welcome no longer shows (BR2.1) and the balance asks for the wealth.
  await addSource(account.email, { startMonth: currentMonth(), amountCents: 500_000 });
  await page.goto("/painel");
  await expect(page).toHaveURL(/\/painel$/);
  const balance = page.getByTestId("person-balance");
  await expect(balance).toHaveAttribute("data-state", "wealth");
  await expect(balance.getByTestId("balance-empty-text")).toHaveText(
    "Informe seu patrimônio para ver o saldo do mês",
  );
  await balance.getByTestId("balance-inform").click();
  await expect(page).toHaveURL(/\/perfil\/rendimentos#patrimonio$/);
  await expect(page.getByTestId("wealth-inform")).toBeVisible();
});
