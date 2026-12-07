import { expect, test } from "@playwright/test";
import { addExpense, openSplit } from "../support/income-split";
import { expectNoViolations } from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";
import { openExpense, ownershipCasa, rowOf } from "../support/ownership";

// Intent 261206, U3 (US2.2; AC2.2.x; BR2.3, BR2.4, BR7.2, BR7.3, BR9.2): Beto answers an expense
// that Ana recorded "Só de Beto": Confirmar makes it his (and the Divisão never counts it), and
// Recusar, after the confirmation dialog, sends it back to Ana as refused.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("Beto confirma o gasto, e a Divisão continua sem ele (AC2.2.1, AC2.2.2)", async ({
  page,
  browser,
}) => {
  const { ana, beto, casa, month } = await ownershipCasa(page, browser);
  await addExpense(casa, ana.account.email, {
    amountCents: 100_000,
    occurredOn: `${month}-01`,
    ownership: "split",
    description: "Aluguel",
  });
  await addExpense(casa, ana.account.email, {
    amountCents: 30_000,
    occurredOn: `${month}-02`,
    ownership: { owner: beto.account.email },
    description: "Presente",
  });

  await openExpense(beto.page, "Presente");
  const panel = beto.page.getByTestId("confirm-panel");
  await expect(panel).toContainText("Ana lançou este gasto como só seu.");
  await expectNoViolations(beto.page, "Edição com Confirmar e Recusar (T6)");
  await beto.page.getByTestId("confirm-expense").click();
  await expect(beto.page.getByTestId("toast")).toHaveText("Gasto confirmado.");
  await expect(panel).toBeHidden();

  // The list says whose it is, for both; the Divisão only splits Aluguel.
  await beto.page.goto("/inicio");
  await expect(rowOf(beto.page, "Presente")).toContainText("Só de Beto");
  await page.reload();
  await expect(rowOf(page, "Presente")).toContainText("Só de Beto");
  await openSplit(page);
  await expect(page.getByTestId("split-total")).toHaveText("Total dividido: R$ 1.000,00");
  await beto.close();
});

test("Beto recusa o gasto depois de confirmar no diálogo, e Ana vê recusado (AC2.2.3, AC2.2.4)", async ({
  page,
  browser,
}) => {
  const { ana, beto, casa, month } = await ownershipCasa(page, browser);
  await addExpense(casa, ana.account.email, {
    amountCents: 45_000,
    occurredOn: `${month}-03`,
    ownership: { owner: beto.account.email },
    description: "Jantar",
  });

  await openExpense(beto.page, "Jantar");
  await beto.page.getByTestId("refuse-expense").click();
  const dialog = beto.page.getByTestId("refuse-dialog");
  await expect(dialog).toContainText(
    "Recusar este gasto? Quem lançou vai decidir o que fazer com ele.",
  );
  await expectNoViolations(beto.page, "Diálogo de recusa (T6)");
  // Canceling changes nothing.
  await beto.page.getByTestId("refuse-dialog-cancel").click();
  await expect(beto.page.getByTestId("confirm-panel")).toBeVisible();
  await beto.page.getByTestId("refuse-expense").click();
  await beto.page.getByTestId("refuse-dialog-confirm").click();
  await expect(beto.page.getByTestId("toast")).toHaveText("Gasto recusado.");
  await expect(beto.page.getByTestId("confirm-panel")).toBeHidden();

  await page.reload();
  await expect(rowOf(page, "Jantar")).toContainText("recusado por Beto");
  await beto.close();
});
