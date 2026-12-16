import AxeBuilder from "@axe-core/playwright";
import { waitForAnimations } from "../support/animations";
import { devices, expect, type Page, test } from "@playwright/test";
import { currentMonth } from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";
import { addTransactions, monthFromNow } from "../support/overview";

// NFR8.5 (BR19.6, BR19.13, AC3.2.3): no WCAG 2.1 AA violation in the summary (T7) and the home
// with the BalanceCard, and the month navigation and "Ver tabela" with the keyboard only.
// Keyboard use is checked on a desktop browser, as in U1–U4.
test.use({ ...devices["Desktop Chrome"] });

test.beforeEach(async () => {
  await resetAuthAttempts();
});

async function expectNoViolations(page: Page, name: string) {
  // The page title is rewritten after a server action; wait for it, then axe checks the page.
  await expect(page, name).toHaveTitle(/\S/);
  await waitForAnimations(page);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
  );
  expect(summary, name).toEqual([]);
}

async function tabUntil(page: Page, testId: string) {
  const target = page.getByTestId(testId);
  for (
    let i = 0;
    i < 60 && !(await target.evaluate((el) => el === document.activeElement));
    i += 1
  ) {
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

async function arrange(page: Page, name: string) {
  const account = await confirmedAccount(name);
  await signIn(page, account);
  await addTransactions(account.email, "Pessoal", [
    { amountCents: 200_000, category: "Moradia", occurredOn: `${currentMonth()}-01` },
    { amountCents: 50_000, category: "Mercado", occurredOn: `${currentMonth()}-02` },
    { amountCents: 30_000, category: "Lazer", occurredOn: `${monthFromNow(-1)}-10` },
  ]);
  await page.reload();
}

test("Resumo e início sem violação AA (NFR8.5)", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await arrange(page, "Ana");
  await expect(page.getByTestId("balance-card")).toBeVisible();
  await expectNoViolations(page, "início com o BalanceCard (T3)");

  await page.goto("/resumo");
  await expect(page.getByTestId("category-bar").first()).toBeVisible();
  await page.getByTestId("monthly-table-toggle").click();
  await expect(page.getByTestId("monthly-table")).toBeVisible();
  await expectNoViolations(page, "Resumo com a tabela aberta (T7)");

  await page.getByTestId("month-previous").click();
  await page.getByTestId("month-previous").click();
  await expect(page.getByTestId("empty-state")).toHaveText(
    "Nada por aqui ainda.Os gastos do mês aparecem aqui, separados por categoria.",
  );
  await expectNoViolations(page, "Resumo sem gastos (T7)");
});

test("navega os meses e abre 'Ver tabela' só com o teclado (NFR8.5)", async ({ page }) => {
  await arrange(page, "Beto");
  await page.goto("/resumo");
  await expect(page.getByTestId("category-bar").first()).toBeVisible();

  // Intent 261209 (FR3.1): ">" goes from the current month to the next one, and there, the limit
  // without anything dated later, it stays focusable and says it is unavailable.
  await tabUntil(page, "month-next");
  await expect(page.getByTestId("month-next")).toHaveAccessibleName("Próximo mês");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`\\?mes=${monthFromNow(1)}$`));
  await expect(page.getByTestId("month-future")).toHaveText("Futuro");
  await expect(page.getByTestId("month-next")).toBeFocused();
  await expect(page.getByTestId("month-next")).toHaveAccessibleName("Próximo mês, indisponível");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`\\?mes=${monthFromNow(1)}$`));

  await tabUntil(page, "month-previous");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/resumo$/);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`\\?mes=${monthFromNow(-1)}$`));
  await expect(page.getByTestId("category-bar").first()).toContainText("Lazer, R$ 300,00, 100%");
  await expect(page.getByTestId("month-previous")).toBeFocused();

  await tabUntil(page, "monthly-table-toggle");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("monthly-table-toggle")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("monthly-table")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("monthly-table")).toBeHidden();

  // Back to the current month with ">".
  await tabUntil(page, "month-next");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/resumo$/);
  await expect(page.getByTestId("category-bar").first()).toContainText("Moradia");
});
