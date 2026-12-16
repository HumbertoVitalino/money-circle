import { expect, type Page, test } from "@playwright/test";
import { currentMonth, openQuickAdd, recordAndWait } from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";
import { addTransactions, lastNovember, monthFromNow } from "../support/overview";

// US3.1–US3.3 (AC3.1.1, AC3.1.2, AC3.2.1, AC3.2.2, AC3.3.1, AC3.3.2) and NFR9.22: the BalanceCard
// of the home, the summary (T7) with its bars and the last 6 months, and the shared navigation.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

async function openSummary(page: Page) {
  await page.getByTestId("tab-summary").click();
  await expect(page).toHaveURL(/\/resumo/);
  await expect(page.getByTestId("summary")).toBeVisible();
}

test("o início mostra as saídas do mês (AC3.1.1)", async ({ page }) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  const day = `${currentMonth()}-01`;
  await addTransactions(account.email, "Pessoal", [
    { amountCents: 376_544, category: "Moradia", occurredOn: day },
  ]);
  await page.reload();
  // Intent 261206 (U1): an organizer holds only expenses, so there is no "Entradas" here; since
  // U4 (BR7.2, BR7.3) its top shows only "Saídas do mês", never "entradas menos gastos".
  const card = page.getByRole("region", { name: /^Resumo de / });
  await expect(card.getByTestId("balance-amount")).toHaveCount(0);
  await expect(card.getByTestId("balance-income")).toHaveCount(0);
  await expect(card.getByTestId("balance-expense")).toHaveText("R$ 3.765,44");
});

test("um gasto de 30/11 fica em novembro, na lista e no Resumo (AC3.1.2)", async ({ page }) => {
  const account = await confirmedAccount("Beto");
  await signIn(page, account);
  const november = lastNovember();
  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("45,90");
  await page.getByTestId("category-chip-Alimentação").click();
  // Intent 261215 (FR3.1, FR3.3): "Outra data" on the Quando line, on view.
  await page.getByTestId("record-date").fill(`${november}-30`);
  await recordAndWait(page);

  await page.goto(`/inicio?mes=${november}`);
  await expect(page.getByTestId("month-title")).toContainText("Novembro");
  await expect(page.getByTestId("day-label").first()).toHaveText("30/11");
  await expect(page.getByTestId("balance-expense")).toHaveText("R$ 45,90");
  await openSummary(page);
  await expect(page).toHaveURL(new RegExp(`/resumo\\?mes=${november}$`));
  await expect(page.getByTestId("category-bar").first()).toContainText(
    "Alimentação, R$ 45,90, 100%",
  );
});

test("os gastos por categoria somam 100% e um mês sem gastos avisa (AC3.2.1, AC3.2.2)", async ({
  page,
}) => {
  const account = await confirmedAccount("Caio");
  await signIn(page, account);
  const day = `${currentMonth()}-01`;
  await addTransactions(account.email, "Pessoal", [
    { amountCents: 200_000, category: "Moradia", occurredOn: day },
    { amountCents: 100_000, category: "Mercado", occurredOn: day },
    { amountCents: 76_544, category: "Lazer", occurredOn: day },
  ]);
  await page.reload();
  await openSummary(page);
  const bars = page.getByTestId("category-bar");
  await expect(bars).toHaveCount(4);
  await expect(bars.nth(0)).toContainText("Moradia, R$ 2.000,00, 53%");
  await expect(bars.nth(1)).toContainText("Mercado, R$ 1.000,00, 26%");
  await expect(bars.nth(2)).toContainText("Lazer, R$ 765,44, 20%");
  // The remainder of the rounding goes to Outras, shown with R$ 0,00 (Q2).
  await expect(bars.nth(3)).toContainText("Outras, R$ 0,00, 1%");
  // Intent 261209 (FR3.1): in the current month ">" goes on to the next one.
  await expect(page.getByTestId("month-next")).not.toHaveAttribute("aria-disabled");
  await expect(page.getByTestId("month-next")).toHaveAccessibleName("Próximo mês");

  await page.getByTestId("month-previous").click();
  await expect(page.getByTestId("empty-state")).toHaveText(
    "Nada por aqui ainda.Os gastos do mês aparecem aqui, separados por categoria.",
  );
  await expect(page).toHaveURL(new RegExp(`/resumo\\?mes=${monthFromNow(-1)}$`));
  // The list goes to the same month.
  await page.getByTestId("tab-transactions").click();
  await expect(page).toHaveURL(new RegExp(`/inicio\\?mes=${monthFromNow(-1)}$`));
});

test("os últimos 6 meses com a tabela, e só um mês sem erro (AC3.3.1, AC3.3.2)", async ({
  page,
}) => {
  const account = await confirmedAccount("Duda");
  await signIn(page, account);
  await addTransactions(account.email, "Pessoal", [
    { amountCents: 1_000, category: "Mercado", occurredOn: `${monthFromNow(-7)}-05` },
  ]);
  await page.reload();
  await openSummary(page);
  await page.goto(`/resumo?mes=${monthFromNow(-7)}`);
  await expect(page.getByTestId("monthly-bar-expense")).toHaveCount(1);

  await addTransactions(
    account.email,
    "Pessoal",
    Array.from({ length: 6 }, (_, i) => ({
      amountCents: 100_000 * (i + 1),
      category: "Mercado",
      occurredOn: `${monthFromNow(-5 + i)}-10`,
    })),
  );
  await page.goto("/resumo");
  await expect(page.getByTestId("monthly-bar-expense")).toHaveCount(6);
  await page.getByTestId("monthly-table-toggle").click();
  const rows = page.getByTestId("monthly-table-row");
  await expect(rows).toHaveCount(6);
  await expect(rows.last()).toContainText("− R$ 6.000,00");
  await expect(rows.first()).toContainText("− R$ 1.000,00");
});

test("com a rede cortada o Resumo avisa e 'Tentar de novo' carrega (NFR9.22)", async ({ page }) => {
  const account = await confirmedAccount("Eva");
  await signIn(page, account);
  await openSummary(page);
  const state = { cut: true };
  await page.route("**/resumo*", async (route) => {
    const request = route.request();
    if (state.cut && request.method() === "POST" && request.headers()["next-action"]) {
      return route.abort("internetdisconnected");
    }
    return route.continue();
  });
  await page.getByTestId("month-previous").click();
  await expect(page.getByTestId("error-state")).toContainText("Não foi possível carregar.");
  state.cut = false;
  await page.getByTestId("retry-button").click();
  await expect(page.getByTestId("balance-card")).toBeVisible();
  await expect(page.getByTestId("month-title")).toContainText(
    new RegExp(monthFromNow(-1).slice(0, 4)),
  );
});
