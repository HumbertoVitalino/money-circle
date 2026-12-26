import { expect, test } from "@playwright/test";
import { todayInSaoPaulo } from "../support/account";
import { addSource } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import {
  expectNoViolations,
  monthsAgo,
  openEntries,
  openMonthDialog,
} from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261206, U2 (US1.3; F4, F5; BR2.1–BR2.6; AC1.3.5): money that comes in once counts in
// the total of entries of its month and never in the income of the Divisão.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("lança e exclui uma entrada avulsa e vê o total do mês (AC1.3.5)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const month = currentMonth();
  const account = await confirmedAccount("Caio");
  // The profile exists once she signs in for the first time.
  await signIn(page, account);
  await addSource(account.email, { startMonth: monthsAgo(1), amountCents: 300_000 });

  await openEntries(page);
  const dialog = await openMonthDialog(page, month);
  await expect(dialog.getByTestId("month-income-no-one-offs")).toBeVisible();
  await dialog.getByTestId("month-income-add-one-off").click();

  const form = page.getByRole("dialog", { name: "Entrada avulsa" });
  await expect(form).toBeVisible();
  await expect(form.getByTestId("one-off-date-input")).toHaveValue(todayInSaoPaulo());
  await expectNoViolations(page, "R5");
  await form.getByTestId("amount-input").fill("150,00");
  await form.getByTestId("one-off-description-input").fill("Venda da bicicleta");
  await form.getByTestId("one-off-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Entrada lançada.");
  await expect(form).toBeHidden();

  // R4 stays open with the entry and the totals: R$ 3.000,00 in the Divisão, R$ 3.150,00 in all.
  await expect(dialog.getByTestId("month-income-one-off-Venda da bicicleta")).toContainText(
    "R$ 150,00",
  );
  await expect(dialog.getByTestId("month-income-split")).toHaveText("R$ 3.000,00");
  await expect(dialog.getByTestId("month-income-total")).toHaveText("R$ 3.150,00");
  await expectNoViolations(page, "R4 com entrada avulsa");

  await dialog.getByRole("button", { name: "Excluir Venda da bicicleta" }).click();
  const confirm = dialog.getByRole("group", { name: "Excluir entrada avulsa?" });
  await expect(confirm.getByRole("button", { name: "Excluir entrada" })).toBeFocused();
  await expectNoViolations(page, "R4 com a confirmação de excluir");
  await confirm.getByRole("button", { name: "Excluir entrada" }).click();
  await expect(page.getByTestId("toast")).toHaveText("Entrada excluída.");
  await expect(dialog.getByTestId("month-income-no-one-offs")).toBeVisible();
  await expect(dialog.getByTestId("month-income-total")).toHaveText("R$ 3.000,00");
  await dialog.getByTestId("month-income-cancel").click();
  await expect(page.getByTestId("month-income-section-total")).toHaveText("R$ 3.000,00");
});

test("uma entrada com data de outro mês avisa o mês (F4)", async ({ page }) => {
  const account = await confirmedAccount("Duda");
  await signIn(page, account);
  const earlier = monthsAgo(1);

  await openEntries(page);
  const dialog = await openMonthDialog(page, currentMonth());
  await dialog.getByTestId("month-income-add-one-off").click();
  const form = page.getByRole("dialog", { name: "Entrada avulsa" });
  await form.getByTestId("one-off-date-input").fill(`${earlier}-10`);
  await form.getByTestId("amount-input").fill("80,00");
  await form.getByTestId("one-off-description-input").fill("Bico");
  await form.getByTestId("one-off-save").click();
  await expect(page.getByTestId("toast")).toHaveText(/^Entrada lançada em /);
  await expect(dialog.getByTestId("month-income-no-one-offs")).toBeVisible();

  await dialog.getByTestId("month-income-cancel").click();
  await openEntries(page, earlier);
  await expect(page.getByTestId("month-income-section-total")).toHaveText("R$ 80,00");
});
