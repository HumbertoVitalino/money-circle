import { expect, test } from "@playwright/test";
import { balanceLine, openPanel, setStartingWealth } from "../support/balance";
import { currentMonth } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261206, U6 (R13; F1 to F8; AC5.1.1 to AC5.1.6): create a box with what it already has,
// invest with the notice of a negative month, be refused a redemption above the value, update the
// value, delete a movement, archive and restore; and the block and the total wealth on the panel.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("caixinhas: criar, aplicar, resgatar, atualizar, apagar, arquivar e o painel", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const account = await confirmedAccount("Ana");
  // Intent 261220 (FR1.1, FR5.5): a starting wealth alone no longer skips the guided steps;
  // "Fazer depois" leaves them.
  await signIn(page, account, /\/boas-vindas$/);
  await page.getByTestId("guided-defer").click();
  await expect(page).toHaveURL(/\/painel$/);
  // R$ 300,00 of starting wealth this month, so an investment of R$ 500,00 leaves it negative.
  await setStartingWealth(account.email, 30_000, currentMonth());

  // AC5.1.6: the block on the panel invites to create one.
  await openPanel(page);
  await expect(page.getByTestId("panel-savings-empty")).toHaveText(
    "Crie uma caixinha para separar o que você guarda.",
  );
  await page.getByTestId("panel-savings-open").click();
  await expect(page).toHaveURL(/\/investimentos$/);
  await expect(page.getByRole("heading", { level: 1, name: "Investimentos" })).toBeVisible();
  await expect(page.getByTestId("savings-empty")).toBeVisible();
  await expectNoViolations(page, "Investimentos vazia (R13)");

  // F2 (BR1.2): created with R$ 1.000,00 it already has; the balance does not change.
  await page.getByTestId("savings-new").click();
  await page.getByTestId("savings-box-name").fill("Reserva");
  await page.getByTestId("amount-input").fill("1000,00");
  await page.getByTestId("savings-box-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Caixinha criada.");
  await expect(page.getByTestId("savings-value-Reserva")).toHaveText("R$ 1.000,00");
  await expect(page.getByTestId("savings-balance")).toHaveText("R$ 300,00");
  await expect(page.getByTestId("savings-total-wealth")).toHaveText("R$ 1.300,00");

  // F3 (AC5.1.1, BR1.5): the notice in text, and the investment goes through anyway.
  await page.getByTestId("savings-invest-Reserva").click();
  await page.getByTestId("amount-input").fill("500,00");
  await expect(page.getByTestId("savings-negative-notice")).toContainText(
    "vai ficar negativo em R$ 200,00",
  );
  await expectNoViolations(page, "Aplicar com aviso (R13)");
  await page.getByTestId("savings-movement-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Aplicação registrada.");
  await expect(page.getByTestId("savings-value-Reserva")).toHaveText("R$ 1.500,00");
  await expect(page.getByTestId("savings-balance")).toContainText("R$ 200,00 (negativo)");
  await expect(page.getByTestId("savings-total-wealth")).toHaveText("R$ 1.300,00");

  // F4 (AC5.1.3): above the value, refused with the value; nothing changes.
  await page.getByTestId("savings-redeem-Reserva").click();
  await page.getByTestId("amount-input").fill("2000,00");
  await page.getByTestId("savings-movement-save").click();
  await expect(page.getByTestId("savings-movement-error")).toHaveText(
    "A caixinha tem R$ 1.500,00.",
  );
  await page.getByTestId("savings-movement-cancel").click();
  await expect(page.getByTestId("savings-value-Reserva")).toHaveText("R$ 1.500,00");

  // F5 (AC5.1.4): the value of now; only the box and the total wealth change.
  await page.getByTestId("savings-update-Reserva").click();
  await page.getByTestId("amount-input").fill("1600,00");
  await page.getByTestId("savings-value-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Valor atualizado.");
  await expect(page.getByTestId("savings-value-Reserva")).toHaveText("R$ 1.600,00");
  await expect(page.getByTestId("savings-total-wealth")).toHaveText("R$ 1.400,00");

  // F6 (BR1.10): delete the investment; the box loses it and the balance gets it back.
  await page.getByTestId("savings-history-Reserva").click();
  const history = page.getByTestId("savings-movements-Reserva");
  await expect(history.getByTestId("savings-movement")).toHaveCount(1);
  await history.getByTestId("savings-movement-delete").click();
  const confirm = page.getByTestId("savings-movement-confirm");
  await expect(confirm).toContainText("A caixinha perde R$ 500,00");
  await confirm.getByRole("button", { name: "Apagar" }).click();
  await expect(page.getByTestId("toast")).toHaveText("Movimento apagado.");
  await expect(page.getByTestId("savings-value-Reserva")).toHaveText("R$ 1.100,00");
  await expect(page.getByTestId("savings-balance")).toHaveText("R$ 300,00");

  // F7 (BR1.8): archive only at zero; restore from Arquivadas.
  await expect(page.getByTestId("savings-archive-Reserva")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.getByTestId("savings-update-Reserva").click();
  // Intent 261215 (FR5.2): without a digit the field is empty, which is R$ 0,00.
  await page.getByTestId("amount-input").fill("0,00");
  await page.getByTestId("savings-value-save").click();
  await expect(page.getByTestId("savings-value-Reserva")).toHaveText("R$ 0,00");
  await page.getByTestId("savings-archive-Reserva").click();
  await expect(page.getByTestId("toast")).toHaveText("Caixinha arquivada.");
  await page.getByTestId("savings-archived").click();
  await page.getByTestId("savings-restore-Reserva").click();
  await expect(page.getByTestId("toast")).toHaveText("Caixinha restaurada.");
  await expect(page.getByTestId("savings-box-Reserva")).toBeVisible();

  // F8 (AC5.1.6, BR2.3): the block and the total wealth of the current month on the panel.
  await page.getByTestId("savings-update-Reserva").click();
  await page.getByTestId("amount-input").fill("800,00");
  await page.getByTestId("savings-value-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Valor atualizado.");
  await openPanel(page);
  await expect(page.getByTestId("panel-savings-count")).toHaveText("1 caixinha");
  await expect(page.getByTestId("panel-savings-total")).toHaveText("R$ 800,00");
  await expect(balanceLine(page, "balance-total-wealth")).toContainText("R$ 1.100,00");
  await expectNoViolations(page, "Painel com caixinhas (R1)");
});
