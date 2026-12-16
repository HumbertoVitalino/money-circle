import { expect, type Page, test } from "@playwright/test";
import { balanceLine, openPanel, setStartingWealth } from "../support/balance";
import { openMoreOptions, openQuickAdd, recordAndWait } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { ownershipCasa, rowOf } from "../support/ownership";
import { resetAuthAttempts } from "../support/organizers";

// Intent 261206, U7 (R14, R9; F1 to F9; AC6.1.1 to AC6.3.3): the demonstration of the bolt plan.
// Ana creates the VR from the panel, recharges R$ 800,00, records R$ 90,00 in Casa paid with the
// VR (De quem é locked in Só minha, no card), her month balance does not change, Beto sees only
// "VR/VA", "Onde gastei" shows the use, and the VR is archived and restored.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];

async function openBenefits(page: Page) {
  await page.goto("/vr-va");
  await expect(page.getByRole("heading", { level: 1, name: "VR/VA" })).toBeVisible();
}

test("VR: cadastrar, recarregar, gastar na Casa fora da Divisão, Onde gastei, arquivar e restaurar", async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { ana, beto, month } = await ownershipCasa(page, browser);
  await setStartingWealth(ana.account.email, 100_000, month);
  const monthName = MONTH_NAMES[Number(month.slice(5, 7)) - 1]!;

  // F9 (BR1.8, AC6.1.4): the panel block invites to register one and leads to R14.
  await openPanel(page);
  await expect(page.getByTestId("panel-benefits-empty")).toHaveText(
    "Cadastre seu VR ou VA para acompanhar o saldo.",
  );
  const expensesBefore = await balanceLine(page, "balance-my-expenses").textContent();
  await page.getByTestId("panel-benefits-open").click();
  await expect(page).toHaveURL(/\/vr-va$/);
  await expect(page.getByTestId("benefits-empty")).toBeVisible();
  await expectNoViolations(page, "VR/VA vazia (R14)");

  // F1 (BR1.1, AC6.1.1): the VR, named after its kind.
  await page.getByTestId("benefits-new").click();
  await expect(page.getByTestId("benefit-name")).toHaveValue("VR");
  await page.getByTestId("benefit-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Benefício cadastrado.");
  await expect(page.getByTestId("benefit-balance-vr")).toHaveText("R$ 0,00");

  // F2 (BR1.3, AC6.1.1): a recharge of R$ 800,00 today.
  await page.getByTestId("benefit-recharge-vr").click();
  await page.getByTestId("amount-input").fill("800,00");
  await page.getByTestId("benefit-recharge-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Recarga registrada.");
  await expect(page.getByTestId("benefit-balance-vr")).toHaveText("R$ 800,00");

  // F4 (BR2.1, BR2.2; AC6.2.1, AC6.2.3): R$ 90,00 in Casa paid with the VR.
  await page.goto("/inicio");
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");
  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("90,00");
  await page.locator("[data-testid^='category-chip-']").first().click();
  await openMoreOptions(page);
  await expect(page.getByTestId("ownership-split")).toBeChecked();
  await page.getByTestId("paid-with-vr").check();
  await expect(page.getByTestId("paid-with-lock")).toHaveText(
    "Gasto pago com VR/VA é só seu e fica fora da Divisão.",
  );
  await expect(page.getByLabel("Só minha")).toBeChecked();
  await expect(page.getByLabel("Só minha")).toBeDisabled();
  await expect(page.getByTestId("record-card")).toHaveCount(0);
  await expectNoViolations(page, "Registro rápido com Pago com (R9)");
  await recordAndWait(page);

  // BR2.5: Ana sees "VR" without the minus sign; Beto sees only "VR/VA".
  const mine = rowOf(page, "R$ 90,00");
  await expect(mine).toContainText("VR");
  await expect(mine.getByTestId("transaction-amount")).not.toContainText("−");
  await beto.page.goto("/inicio");
  const his = rowOf(beto.page, "R$ 90,00");
  await expect(his).toContainText("VR/VA");
  await expect(his.getByTestId("transaction-amount")).not.toContainText("−");

  // BR2.3 (AC6.2.1): her month balance does not change; the VR goes down.
  await openPanel(page);
  await expect(balanceLine(page, "balance-my-expenses")).toHaveText(expensesBefore ?? "");
  await expect(page.getByTestId("panel-benefit-balance-vr")).toHaveText("R$ 710,00");

  // F6 (BR1.7, AC6.1.3): where it was used this month.
  await openBenefits(page);
  await expect(page.getByTestId("benefit-balance-vr")).toHaveText("R$ 710,00");
  await expect(page.getByText(`Onde gastei o VR em ${monthName}`)).toBeVisible();
  await expect(page.getByTestId("benefits-usage-count")).toHaveText(`1 uso em ${monthName}`);
  await expect(page.getByTestId("benefits-usage").getByTestId("category-bar")).toHaveCount(1);
  await expectNoViolations(page, "VR/VA com uso (R14)");

  // F7 (BR1.6): archive, after saying what happens; restore from Arquivados.
  await page.getByTestId("benefit-archive-vr").click();
  await expect(page.getByTestId("benefit-archive-confirm-impact")).toContainText(
    "O VR sai do Pago com e do painel.",
  );
  await page.getByTestId("benefit-archive-confirm-confirm").click();
  await expect(page.getByTestId("toast")).toHaveText("Benefício arquivado.");
  await expect(page.getByTestId("benefits-empty")).toBeVisible();
  await page.getByTestId("benefits-archived").click();
  await page.locator("[data-testid^='benefit-restore-']").click();
  await expect(page.getByTestId("toast")).toHaveText("Benefício restaurado.");
  await expect(page.getByTestId("benefit-balance-vr")).toHaveText("R$ 710,00");
  await ana.close();
  await beto.close();
});

test("o almoço de R$ 60,00 no Pessoal pago com o VR, e o saldo negativo em destaque", async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { ana, beto, month } = await ownershipCasa(page, browser);
  await setStartingWealth(ana.account.email, 100_000, month);
  await openBenefits(page);
  await page.getByTestId("benefits-new").click();
  await page.getByTestId("benefit-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Benefício cadastrado.");

  // BR2.2: in Pessoal only the card goes away; there is no lock. Recorded from the panel.
  await openPanel(page);
  await page.getByTestId("fab-add").click();
  await page.getByTestId("quick-add-context").click();
  await page.getByTestId("record-organizer").selectOption({ label: "Pessoal" });
  await expect(page.getByTestId("category-chip-Transporte")).toBeVisible();
  await page.getByTestId("amount-input").fill("60,00");
  await page.getByTestId("category-chip-Alimentação").click();
  await page.getByTestId("paid-with-vr").check();
  await expect(page.getByTestId("paid-with-lock")).toBeEmpty();
  await recordAndWait(page);
  await expect(page.getByTestId("month-line").filter({ hasText: "R$ 60,00" })).toContainText("VR");

  // BR1.4 (AC6.1.2): without a recharge the balance is negative, in text and highlighted.
  await openPanel(page);
  await expect(page.getByTestId("panel-benefit-balance-vr")).toHaveText(
    /^−R\$\s60,00 \(negativo\)$/,
  );
  await ana.close();
  await beto.close();
});
