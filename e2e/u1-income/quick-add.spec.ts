import AxeBuilder from "@axe-core/playwright";
import { waitForAnimations } from "../support/animations";
import { expect, type Page, test } from "@playwright/test";
import { openQuickAdd, recordAndWait } from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261206, U1 (US1.5; FR4.1, FR4.2; BR4.1; AC1.5.1, AC1.5.2): an organizer holds only
// expenses. The quick record offers no income, and the server refuses one sent anyway.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

async function expectNoViolations(page: Page, name: string) {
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

test("o registro rápido só lança gasto, com categorias de gasto (AC1.5.1, AC1.5.2)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const account = await confirmedAccount("Ana");
  await signIn(page, account);

  await openQuickAdd(page);
  await expect(page.getByRole("dialog", { name: "Novo gasto" })).toBeVisible();
  await expect(page.getByTestId("kind-income")).toHaveCount(0);
  await expect(page.getByTestId("kind-expense")).toHaveCount(0);
  await expect(page.getByTestId("category-chip-Mercado")).toBeVisible();
  await expect(page.getByTestId("category-chip-Salário")).toHaveCount(0);
  await expectNoViolations(page, "registro rápido só de gasto (T4)");

  await page.getByTestId("amount-input").fill("42,00");
  await page.getByTestId("category-chip-Mercado").click();
  await recordAndWait(page);
  const row = page.getByTestId("transaction-row").first();
  await expect(row.getByTestId("transaction-amount")).toHaveText("− R$ 42,00");

  // AC1.5.2: the expense opens as an expense, with no way to turn it into an income.
  await row.click();
  await expect(page).toHaveURL(/\/lancamentos\//);
  await expect(page.getByTestId("edit-kind")).toHaveText("Gasto · Pessoal");
  await expect(page.getByTestId("kind-income")).toHaveCount(0);
});

test("o servidor recusa uma entrada enviada mesmo assim (AC1.5.2, BR4.1)", async ({ page }) => {
  const account = await confirmedAccount("Rafa");
  await signIn(page, account);

  // The screen never sends a kind; this rewrites the server action call to ask for an income.
  await page.route("**/inicio", async (route) => {
    const request = route.request();
    const body = request.postData();
    if (request.method() !== "POST" || !request.headers()["next-action"] || !body) {
      return route.continue();
    }
    return route.continue({ postData: body.replace('[{"', '[{"kind":"income","') });
  });

  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("4000,00");
  await page.getByTestId("category-chip-Mercado").click();
  await page.getByTestId("record-button").click();
  await expect(
    page.getByText("Aqui você registra só gastos. Sua renda fica em Perfil > Rendimentos."),
  ).toBeVisible();
  await expect(page.getByTestId("amount-input")).toHaveValue("4.000,00");
  await page.unroute("**/inicio");
  await page.reload();
  await expect(page.getByTestId("empty-state")).toBeVisible();
});
