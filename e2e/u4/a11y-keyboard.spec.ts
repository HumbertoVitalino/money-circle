import AxeBuilder from "@axe-core/playwright";
import { waitForAnimations } from "../support/animations";
import { devices, expect, type Page, test } from "@playwright/test";
import {
  cardToast,
  currentMonth,
  openMoreOptions,
  openQuickAdd,
  previousMonth,
  recordAndWait,
} from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// NFR8.4: no WCAG 2.1 AA violation in the full quick record (T4), the edit screen (T6), the cards
// (T9) and the recurring screen (T11); recording an installment purchase and editing a recurring
// transaction with the keyboard only. Keyboard use is checked on a desktop browser, as in U1–U3.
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

test("T4, T6, T9 e T11 sem violação AA", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const account = await confirmedAccount("Ana");
  await signIn(page, account);

  await openQuickAdd(page);
  // Intent 261215 (FR3.1): the Quando line is on view without opening anything.
  await openMoreOptions(page);
  await expectNoViolations(page, "registro completo (T4)");
  await page.getByTestId("amount-input").fill("2000,00");
  await page.getByTestId("category-chip-Moradia").click();
  await page.getByTestId("record-date").fill(`${previousMonth()}-01`);
  await page.getByTestId("record-description").fill("Aluguel");
  await page.getByTestId("record-recurring").check();
  await recordAndWait(page);

  await page.reload();
  await page.getByTestId("transaction-row").first().click();
  await expect(page.getByTestId("edit-screen")).toBeVisible();
  await expectNoViolations(page, "edição (T6)");

  await page.goto("/cartoes");
  await page.getByTestId("new-card-button").click();
  await expect(page.getByTestId("card-dialog")).toBeVisible();
  await expectNoViolations(page, "cartões com o cadastro aberto (T9)");
  await page.keyboard.press("Escape");

  await page.goto("/perfil/recorrentes");
  await expect(page.getByTestId("recurring-row-Aluguel")).toBeVisible();
  await expectNoViolations(page, "recorrentes (T11)");
});

test("registra um parcelado e edita um recorrente só com o teclado", async ({ page }) => {
  const account = await confirmedAccount("Beto");
  await signIn(page, account);

  // A card first, with the keyboard (T9; intent 261206, U5: R10 at /cartoes).
  await page.goto("/cartoes");
  await tabUntil(page, "new-card-button");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("card-name-input")).toBeFocused();
  await page.keyboard.type("Nubank");
  await page.keyboard.press("Tab");
  await page.keyboard.type("31");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("card-row-Nubank")).toBeVisible();

  // The installment purchase (T4).
  await page.goto("/inicio");
  await expect(page.getByTestId("fab-add")).toBeVisible();
  await tabUntil(page, "fab-add");
  await page.keyboard.press("Enter");
  // Intent 261215 (FR2.1, FR2.2): the sheet takes the focus; Tab reaches the amount.
  await expect(page.getByRole("dialog", { name: "Novo gasto" })).toBeFocused();
  await tabUntil(page, "amount-input");
  await page.keyboard.type("30000");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("category-chip-Alimentação")).toBeFocused();
  await page.keyboard.press("Space");
  // Intent 261206, U5 (R-03): the card list starts at "Sem cartão"; the arrow chooses Nubank.
  // Work 261209-usability-quick-wins (FR6.1): it is the chip on the line of "Hoje", before "Mais
  // opções".
  await tabUntil(page, "record-card");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("record-card")).toHaveValue(/[0-9a-f-]{36}/);
  await tabUntil(page, "more-options");
  await page.keyboard.press("Enter");
  await tabUntil(page, "record-installments");
  await page.keyboard.press("Space");
  await tabUntil(page, "installment-count");
  await page.keyboard.press("ArrowDown"); // 3x
  await expect(page.getByTestId("installment-preview")).toContainText("3 parcelas de R$ 100,00");
  await tabUntil(page, "record-button");
  await page.keyboard.press("Enter");
  // FR1.1: closing on the 31st, the first installment is in this month's invoice.
  await expect(page.getByTestId("toast")).toHaveText(cardToast(currentMonth(), 3));
  await expect(page.getByTestId("transaction-row").first()).toContainText("1/3");

  // A recurring transaction, then edited "este e os próximos" with the keyboard (T6).
  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("50,00");
  await page.getByTestId("category-chip-Saúde").click();
  await openMoreOptions(page);
  await page.getByTestId("record-recurring").check();
  await recordAndWait(page);
  const recurring = page.getByTestId("transaction-row").filter({ hasText: "recorrente" });
  await recurring.first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("edit-screen")).toBeVisible();
  await tabUntil(page, "amount-input");
  await page.keyboard.press("End");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  await page.keyboard.press("Backspace");
  // Intent 261215 (FR5.2): each Backspace took a digit away; the digits enter into the cents.
  await expect(page.getByTestId("amount-input")).toHaveValue("");
  await page.keyboard.type("6000");
  await tabUntil(page, "edit-save");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("scope-dialog")).toBeVisible();
  // A radio group takes one Tab stop; the arrows choose inside it.
  await tabUntil(page, "save-scope-only");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("save-scope-forward")).toBeChecked();
  await tabUntil(page, "scope-continue");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(
    page.getByTestId("transaction-row").filter({ hasText: "recorrente" }).first(),
  ).toContainText("R$ 60,00");
});
