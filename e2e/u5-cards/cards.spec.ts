import { expect, test } from "@playwright/test";
import { createCard } from "../support/cards";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261206, U5 (R10; F1 to F3; BR1.1, BR1.2): the cards have their own screen; create,
// change the closing day, archive and restore; Perfil > Cartões leads there.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("cria, muda, arquiva e restaura um cartão na tela Cartões", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const account = await confirmedAccount("Gabi");
  await signIn(page, account);

  // The old address leads to the new screen.
  await page.goto("/perfil/cartoes");
  await expect(page).toHaveURL(/\/cartoes$/);
  await expect(page.getByRole("heading", { level: 1, name: "Cartões" })).toBeVisible();
  await expect(page.getByTestId("cards-empty")).toBeVisible();
  await expectNoViolations(page, "Cartões vazia (R10)");

  await createCard(page, "Nubank", 5);
  const row = page.getByTestId("card-row-Nubank");
  await expect(row).toContainText("Nubank (seu)");
  await expect(row).toContainText("fecha dia 5");
  await expect(row).toContainText("Situação: em aberto");
  await expect(page.getByTestId("card-total-Nubank")).toHaveText("R$ 0,00");
  await expectNoViolations(page, "Cartões com um cartão (R10)");

  await page.getByTestId("card-edit-Nubank").click();
  await page.getByTestId("card-closing-day-input").fill("12");
  await page.getByTestId("card-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Cartão alterado.");
  await expect(row).toContainText("fecha dia 12");

  await page.getByTestId("card-archive-Nubank").click();
  await expect(page.getByTestId("toast")).toHaveText("Cartão arquivado.");
  await expect(row).toHaveCount(0);
  await page.getByTestId("cards-archived").click();
  await page.getByTestId("card-restore-Nubank").click();
  await expect(page.getByTestId("toast")).toHaveText("Cartão restaurado.");
  await expect(page.getByTestId("card-row-Nubank")).toBeVisible();

  // The row opens the invoice of the current month.
  await page.getByTestId("card-invoice-link-Nubank").click();
  await expect(page).toHaveURL(/\/cartoes\/[0-9a-f-]{36}\/fatura\?mes=\d{4}-\d{2}$/);
  await expect(page.getByTestId("invoice-empty")).toHaveText(
    "Nada por aqui ainda.As compras desta fatura aparecem aqui.",
  );
  await expectNoViolations(page, "Fatura vazia (R12)");
});
