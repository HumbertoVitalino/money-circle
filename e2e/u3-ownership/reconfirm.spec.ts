import { expect, test } from "@playwright/test";
import { addExpense } from "../support/income-split";
import { expectNoViolations } from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";
import { openExpense, ownershipCasa, rowOf } from "../support/ownership";

// Intent 261206, U3 (US2.3; AC2.3.x; BR3.4, BR3.5): Ana changes the amount of an expense Beto
// already confirmed; the screen warns that he will have to confirm it again, and after saving it
// waits for him once more.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("mudar o valor de um confirmado avisa e o gasto volta a esperar Beto (AC2.3.1, AC2.3.2)", async ({
  page,
  browser,
}) => {
  const { ana, beto, casa, month } = await ownershipCasa(page, browser);
  await addExpense(casa, ana.account.email, {
    amountCents: 50_000,
    occurredOn: `${month}-05`,
    ownership: { owner: beto.account.email, status: "confirmed" },
    description: "Curso",
  });

  await openExpense(page, "Curso");
  // Confirmed and unchanged: no sentence, no warning.
  await expect(page.getByTestId("edit-ownership-sentence")).toHaveCount(0);
  await expect(page.getByTestId("edit-ownership-reconfirm")).toHaveCount(0);
  await page.getByTestId("amount-input").fill("600,00");
  await expect(page.getByTestId("edit-ownership-reconfirm")).toHaveText(
    "Beto vai precisar confirmar este gasto de novo.",
  );
  await expectNoViolations(page, "Edição com o aviso de reconfirmação (T6)");
  await page.getByTestId("edit-save").click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(rowOf(page, "Curso")).toContainText("aguardando confirmação de Beto");

  await beto.page.reload();
  await expect(rowOf(beto.page, "Curso")).toContainText("aguardando sua confirmação");
  await beto.close();
});
