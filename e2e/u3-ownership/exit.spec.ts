import { expect, test } from "@playwright/test";
import { addExpense } from "../support/income-split";
import { expectNoViolations } from "../support/month-income";
import { openMembers, resetAuthAttempts } from "../support/organizers";
import { openExpense, ownershipCasa, rowOf } from "../support/ownership";

// Intent 261206, U3 (BR6.1, BR6.3): Beto leaves Casa while an expense "Só de Beto" still waits for
// him; it becomes refused with the mark of the exit, and Ana decides what to do with it.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("a pessoa nomeada sai e o gasto fica recusado com a marca da saída (BR6.1, BR6.3)", async ({
  page,
  browser,
}) => {
  const { ana, beto, casa, month } = await ownershipCasa(page, browser);
  await addExpense(casa, ana.account.email, {
    amountCents: 25_000,
    occurredOn: `${month}-06`,
    ownership: { owner: beto.account.email },
    description: "Ingresso",
  });

  await openMembers(beto.page);
  await beto.page.getByTestId("leave-organizer").click();
  await beto.page.getByTestId("confirm-dialog-confirm").click();
  await expect(beto.page.getByTestId("organizer-name")).toHaveText("Pessoal");
  await beto.close();

  await page.reload();
  await expect(rowOf(page, "Ingresso")).toContainText("recusado: ex-membro saiu do organizador");
  await openExpense(page, "Ingresso");
  await expect(page.getByTestId("refused-panel")).toContainText(
    "Recusado: ex-membro saiu do organizador. O que fazer com este gasto?",
  );
  await expectNoViolations(page, "Edição de um recusado pela saída (T6)");
});
