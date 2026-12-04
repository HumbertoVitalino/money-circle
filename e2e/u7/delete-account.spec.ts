import { expect, test } from "@playwright/test";
import { currentMonth } from "../support/ledger";
import { accountRows, submitSignIn } from "../support/account-flows";
import {
  addExpense,
  openSplit,
  setIncome,
  sharedOrganizer,
  signedInMembers,
} from "../support/income-split";
import { openMembers, resetAuthAttempts } from "../support/organizers";

// US6.2 (F8; BR21.16–BR21.19): Beto deletes his account while sharing "Casa" with Ana. He goes
// to "Entrar" with "Sua conta foi excluída."; Ana keeps his expenses as "ex-membro" and the
// totals of Casa (balance, income and expense of the month) do not change.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("excluir a conta com um organizador compartilhado", async ({ page, browser }) => {
  const [ana, beto] = await signedInMembers(page, browser, ["Ana", "Beto"]);
  const anaEmail = ana!.account.email;
  const betoEmail = beto!.account.email;
  const casa = await sharedOrganizer([anaEmail, betoEmail]);
  const month = currentMonth();
  await setIncome(casa, anaEmail, month, 500_000);
  await setIncome(casa, betoEmail, month, 300_000);
  await addExpense(casa, betoEmail, {
    amountCents: 120_000,
    occurredOn: `${month}-01`,
    splitMode: "split",
  });
  await addExpense(casa, anaEmail, {
    amountCents: 45_000,
    occurredOn: `${month}-01`,
    splitMode: "split",
  });

  // Ana's totals of Casa before the deletion.
  await page.goto("/inicio");
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");
  await expect(page.getByTestId("transaction-row")).toHaveCount(2);
  await expect(page.getByTestId("transaction-row").filter({ hasText: "Beto" })).toHaveCount(1);
  const balanceBefore = await page.getByTestId("balance-amount").innerText();
  const expenseBefore = await page.getByTestId("balance-expense").innerText();
  const incomeBefore = await page.getByTestId("balance-income").innerText();
  // Both expenses are split while Casa has two members (U6).
  await openSplit(page);
  await expect(page.getByTestId("split-total")).toHaveText("Total dividido: R$ 1.650,00");

  // Beto: the dialog asks for EXCLUIR; anything else keeps "Excluir conta" disabled (BR21.16).
  const betoPage = beto!.page;
  await betoPage.goto("/perfil");
  await betoPage.getByTestId("delete-account-open").click();
  const dialog = betoPage.getByTestId("delete-account-dialog");
  await expect(dialog).toBeVisible();
  await expect(betoPage.getByTestId("delete-account-dialog-impact")).toContainText(
    "Isso não pode ser desfeito.",
  );
  const confirm = betoPage.getByTestId("delete-account-dialog-confirm");
  await expect(confirm).toBeDisabled();
  await betoPage.getByTestId("delete-account-confirmation").fill("excluir");
  await expect(confirm).toBeDisabled();
  await betoPage.getByTestId("delete-account-confirmation").fill("  EXCLUIR ");
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await expect(betoPage).toHaveURL(/\/entrar\?aviso=conta-excluida$/);
  await expect(betoPage.getByTestId("signin-notice")).toHaveText("Sua conta foi excluída.");
  expect(await accountRows(betoEmail)).toEqual({ authUsers: 0, profiles: 0 });

  // Beto can no longer sign in (BR21.18).
  await submitSignIn(betoPage, beto!.account, /\/entrar/);
  await expect(betoPage.getByTestId("signin-message")).toHaveText("Email ou senha incorretos.");

  // Ana: Beto's expense stays, as "ex-membro", and the totals are the same (BR21.19).
  await page.goto("/inicio");
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");
  await expect(page.getByTestId("transaction-row")).toHaveCount(2);
  await expect(page.getByTestId("transaction-row").filter({ hasText: "Beto" })).toHaveCount(0);
  await expect(page.getByTestId("transaction-row").filter({ hasText: "ex-membro" })).toHaveCount(1);
  await expect(page.getByTestId("balance-amount")).toHaveText(balanceBefore);
  await expect(page.getByTestId("balance-expense")).toHaveText(expenseBefore);
  await expect(page.getByTestId("balance-income")).toHaveText(incomeBefore);
  // With Ana as the only member, Casa no longer offers the Divisão (U6: it needs two members),
  // so the address leads back to Início with the same totals.
  await page.goto("/divisao");
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(page.getByTestId("balance-expense")).toHaveText(expenseBefore);

  // Ana is the only member left of Casa.
  await openMembers(page);
  await expect(page.getByTestId("member-row-Beto")).toHaveCount(0);
  await expect(page.getByTestId("member-row-Ana")).toBeVisible();
  await beto!.close();
});
