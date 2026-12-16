import { expect, test } from "@playwright/test";
import { balanceLine, openPanel, tabUntil } from "../support/balance";
import { addSource, monthName } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261206, U4 (US1.4, US3.2; R3, F3; BR1.1 to BR1.4): the starting wealth is informed in
// Perfil > Rendimentos, starts the balance in the current month, and a change recalculates every
// month since then; the form says so before saving.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

/** "dezembro de 2026", as the balance writes the start month. */
function monthWithYear(month: string): string {
  return `${monthName(month)} de ${month.slice(0, 4)}`;
}

test("informar e mudar o patrimônio, e o saldo do mês acompanha (BR1.1 a BR1.4)", async ({
  page,
}) => {
  const month = currentMonth();
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  await addSource(account.email, { startMonth: month, amountCents: 500_000 });

  await page.goto("/perfil/rendimentos");
  const section = page.getByTestId("wealth-section");
  await expect(section.getByRole("heading", { name: "Patrimônio" })).toBeVisible();
  await expect(page.getByTestId("wealth-amount")).toHaveCount(0);

  // [Informar] with the keyboard.
  await tabUntil(page, "wealth-inform");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Patrimônio" });
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId("starting-wealth-hint")).toHaveText(
    "Seu saldo começa neste mês, com este valor. Dívidas entram como gastos.",
  );
  await expectNoViolations(page, "Patrimônio (R3)");

  // An empty field is refused next to it; nothing is sent.
  await page.getByTestId("starting-wealth-save").click();
  await expect(page.getByTestId("starting-wealth-field-error")).toHaveText(
    "Digite um valor em reais",
  );
  await page.getByTestId("amount-input").fill("10000,00");
  await page.getByTestId("starting-wealth-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Patrimônio salvo.");
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("wealth-amount")).toHaveText("R$ 10.000,00");
  await expect(page.getByTestId("wealth-start")).toHaveText(
    `Seu saldo começa em ${monthWithYear(month)}.`,
  );

  // The balance of the month starts with it (BR4.1).
  await openPanel(page);
  await expect(page.getByTestId("person-balance")).toHaveAttribute("data-state", "balance");
  await expect(balanceLine(page, "balance-opening")).toContainText("R$ 10.000,00");
  await expect(balanceLine(page, "balance-income")).toContainText("R$ 5.000,00");
  await expect(balanceLine(page, "balance-my-expenses")).toContainText("R$ 0,00");
  await expect(balanceLine(page, "balance-closing")).toContainText("R$ 15.000,00");

  // A change: the warning is part of the field's description (BR1.4); the start stays. Intent
  // 261206, U6 (BR1.3, F9): so is the sentence about the boxes.
  await page.goto("/perfil/rendimentos");
  await page.getByTestId("wealth-edit").click();
  await expect(page.getByTestId("amount-input")).toHaveValue("10.000,00");
  await expect(page.getByTestId("amount-input")).toHaveAccessibleDescription(
    `Mudar o patrimônio muda o saldo de todos os meses desde ${monthWithYear(month)}. ` +
      "Não conte o que está nas caixinhas: elas entram no patrimônio total.",
  );
  await expectNoViolations(page, "Patrimônio, mudança (R3)");
  await page.getByTestId("amount-input").fill("12000,00");
  await page.getByTestId("starting-wealth-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Patrimônio salvo.");
  await expect(page.getByTestId("wealth-amount")).toHaveText("R$ 12.000,00");
  await expect(page.getByTestId("wealth-start")).toHaveText(
    `Seu saldo começa em ${monthWithYear(month)}.`,
  );

  await openPanel(page);
  await expect(balanceLine(page, "balance-opening")).toContainText("R$ 12.000,00");
  await expect(balanceLine(page, "balance-closing")).toContainText("R$ 17.000,00");
});

test("Cancelar fecha sem salvar e devolve o foco a Informar", async ({ page }) => {
  const account = await confirmedAccount("Bia");
  await signIn(page, account);
  await addSource(account.email, { startMonth: currentMonth(), amountCents: 300_000 });
  await page.goto("/perfil/rendimentos");
  await page.getByTestId("wealth-inform").click();
  await page.getByTestId("amount-input").fill("500,00");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Patrimônio" })).toBeHidden();
  await expect(page.getByTestId("wealth-inform")).toBeFocused();
  await expect(page.getByTestId("wealth-amount")).toHaveCount(0);
});
