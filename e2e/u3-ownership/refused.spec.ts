import { expect, test } from "@playwright/test";
import { addExpense, openSplit } from "../support/income-split";
import { expectNoViolations } from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";
import { openExpense, ownershipCasa, rowOf } from "../support/ownership";

// Intent 261206, U3 (US2.2; AC2.2.x; BR4.1, BR9.2): Ana decides what happens to the expenses Beto
// refused: "Fica só minha", "Dividir" (it enters the Divisão) and "Apagar".
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("Ana decide os recusados: fica só minha, dividir e apagar (AC2.2.5, AC2.2.6, AC2.2.7)", async ({
  page,
  browser,
}) => {
  const { ana, beto, casa, month } = await ownershipCasa(page, browser);
  const refused = { owner: beto.account.email, status: "refused" as const };
  for (const [description, amountCents] of [
    ["Livro", 10_000],
    ["Mercado grande", 50_000],
    ["Taxa errada", 7_000],
  ] as const) {
    await addExpense(casa, ana.account.email, {
      amountCents,
      occurredOn: `${month}-04`,
      ownership: refused,
      description,
    });
  }
  await beto.close();

  // Fica só minha.
  await openExpense(page, "Livro");
  await expect(page.getByTestId("refused-panel")).toContainText(
    "Beto recusou este gasto. O que fazer com ele?",
  );
  await expectNoViolations(page, "Edição de um recusado (T6)");
  await page.getByTestId("refused-keep-mine").click();
  await expect(page.getByTestId("toast")).toHaveText("Alterações salvas.");
  await expect(page.getByTestId("refused-panel")).toBeHidden();
  await page.goto("/inicio");
  await expect(rowOf(page, "Livro")).toContainText("Só de Ana");

  // Dividir: no mark, and the Divisão counts it.
  await openExpense(page, "Mercado grande");
  await page.getByTestId("refused-split").click();
  await expect(page.getByTestId("toast")).toHaveText("Alterações salvas.");
  await page.goto("/inicio");
  await expect(rowOf(page, "Mercado grande")).not.toContainText("recusado");
  await expect(rowOf(page, "Mercado grande")).not.toContainText("Só de");
  await openSplit(page);
  await expect(page.getByTestId("split-total")).toHaveText("Total dividido: R$ 500,00");

  // Apagar, after the dialog.
  await openExpense(page, "Taxa errada");
  await page.getByTestId("refused-delete").click();
  await page.getByTestId("delete-dialog-confirm").click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(rowOf(page, "Taxa errada")).toHaveCount(0);
});
