import AxeBuilder from "@axe-core/playwright";
import { devices, expect, type Page, test } from "@playwright/test";
import { currentMonth } from "../support/ledger";
import {
  addExpense,
  openSplit,
  setIncome,
  sharedOrganizer,
  signedInMembers,
} from "../support/income-split";
import { resetAuthAttempts } from "../support/organizers";

// NFR8.6: no WCAG 2.1 AA violation in the Divisão (T8) with the income dialog, the
// withdrawal confirmation and the band of the organizer; informing the income and marking an
// expense as individual with the keyboard only. Keyboard use is checked on a desktop browser, as
// in U1–U5.
test.use({ ...devices["Desktop Chrome"] });

test.beforeEach(async () => {
  await resetAuthAttempts();
});

async function expectNoViolations(page: Page, name: string) {
  // The page title is rewritten after a server action; wait for it, then axe checks the page.
  await expect(page, name).toHaveTitle(/\S/);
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

test("Divisão, diálogo da renda e faixa sem violação AA (NFR8.6)", async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);
  const casa = await sharedOrganizer([ana!.account.email, rafa!.account.email]);
  const month = currentMonth();
  await setIncome(casa, rafa!.account.email, month, 400_000);
  await addExpense(casa, rafa!.account.email, {
    amountCents: 320_000,
    occurredOn: `${month}-01`,
    splitMode: "split",
  });

  await page.reload();
  await expect(page.getByTestId("pending-income")).toBeVisible();
  await expectNoViolations(page, "início com a faixa de renda pendente (T3)");

  await openSplit(page);
  await expect(page.getByTestId("split-missing")).toBeVisible();
  await expectNoViolations(page, "Divisão com renda faltando (T8)");

  await page.getByTestId("income-open").click();
  await expect(page.getByTestId("income-dialog")).toBeVisible();
  await expect(page.getByTestId("income-deduction")).toBeVisible();
  await expectNoViolations(page, "diálogo da renda com consentimento (T8)");
  await page.getByTestId("amount-input").fill("6000");
  await page.getByTestId("income-consent").check();
  await page.getByTestId("income-save").click();
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "complete");
  await expectNoViolations(page, "Divisão completa (T8)");

  await page.getByTestId("income-withdraw").click();
  await expect(page.getByTestId("withdraw-dialog")).toBeVisible();
  await expectNoViolations(page, "confirmação de parar de usar a renda (F6)");
  await page.keyboard.press("Escape");
  await rafa!.close();
});

test("informa a renda e marca uma despesa como individual só com o teclado (NFR8.6)", async ({
  page,
  browser,
}) => {
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);
  const casa = await sharedOrganizer([ana!.account.email, rafa!.account.email]);
  await setIncome(casa, rafa!.account.email, currentMonth(), 400_000);
  await rafa!.close();

  // The income (T8): open the dialog, type, accept the consent and save with the keyboard.
  await openSplit(page);
  await tabUntil(page, "income-open");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("income-dialog")).toBeVisible();
  await tabUntil(page, "amount-input");
  await page.keyboard.type("6000");
  await tabUntil(page, "income-consent");
  await page.keyboard.press("Space");
  await expect(page.getByTestId("income-consent")).toBeChecked();
  await tabUntil(page, "income-save");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("toast")).toHaveText("Renda salva.");
  await expect(page.getByTestId("income-card-amount")).toHaveText("R$ 6.000,00");
  await expect(page.getByTestId("income-open")).toBeFocused();

  // The expense marked "Individual" in "Mais opções" (T4): the radio group is one Tab stop and
  // the arrows choose inside it.
  await page.goto("/inicio");
  await expect(page.getByTestId("fab-add")).toBeVisible();
  await tabUntil(page, "fab-add");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("amount-input")).toBeFocused();
  await page.keyboard.type("80");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("category-chip-Moradia")).toBeFocused();
  await page.keyboard.press("Space");
  await tabUntil(page, "more-options");
  await page.keyboard.press("Enter");
  await tabUntil(page, "split-mode-split");
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByTestId("split-mode-individual")).toBeChecked();
  await tabUntil(page, "record-button");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");
  await expect(page.getByTestId("transaction-row").first()).toContainText("individual");
});
