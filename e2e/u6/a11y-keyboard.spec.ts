import AxeBuilder from "@axe-core/playwright";
import { waitForAnimations } from "../support/animations";
import { devices, expect, type Page, test } from "@playwright/test";
import { currentMonth } from "../support/ledger";
import {
  addExpense,
  addSource,
  openSplit,
  setProfileIncome,
  sharedOrganizer,
  signedInMembers,
} from "../support/income-split";
import { resetAuthAttempts } from "../support/organizers";

// NFR8.6: no WCAG 2.1 AA violation in the Divisão (T8) with the consent request, the visibility
// choice and the withdrawal confirmation; accepting the consent and marking an expense as "Só
// minha" (intent 261206 U3, in place of "Individual") with the keyboard only. Keyboard use is
// checked on a desktop browser, as in U1–U5.
// Since intent 261206 (U1) the income comes from the profile, so there is no income dialog here.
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

test("Divisão, consentimento e confirmação sem violação AA (NFR8.6)", async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);
  const casa = await sharedOrganizer([ana!.account.email, rafa!.account.email]);
  const month = currentMonth();
  await setProfileIncome(casa, rafa!.account.email, month, 400_000);
  await addSource(ana!.account.email, { startMonth: month, amountCents: 600_000 });
  await addExpense(casa, rafa!.account.email, {
    amountCents: 320_000,
    occurredOn: `${month}-01`,
    ownership: "split",
  });

  await openSplit(page);
  await expect(page.getByTestId("split-missing")).toBeVisible();
  await expect(page.getByTestId("split-consent-text")).toBeVisible();
  await expectNoViolations(page, "Divisão com o consentimento faltando (T8)");

  await page.getByTestId("split-consent-accept").click();
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "complete");
  await expect(page.getByTestId("split-deduction-warning")).toBeVisible();
  await expectNoViolations(page, "Divisão completa, com a escolha de quem vê (T8)");

  await page.getByTestId("income-withdraw").click();
  await expect(page.getByTestId("withdraw-dialog")).toBeVisible();
  await expectNoViolations(page, "confirmação de parar de usar a renda (F9)");
  await page.keyboard.press("Escape");
  await rafa!.close();
});

test("aceita o consentimento e marca uma despesa como só minha só com o teclado (NFR8.6)", async ({
  page,
  browser,
}) => {
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);
  const casa = await sharedOrganizer([ana!.account.email, rafa!.account.email]);
  const month = currentMonth();
  await setProfileIncome(casa, rafa!.account.email, month, 400_000);
  await addSource(ana!.account.email, { startMonth: month, amountCents: 600_000 });
  await rafa!.close();

  // The consent (T8): reach "Aceitar" and accept it with the keyboard, then choose who sees.
  await openSplit(page);
  await expect(page.getByTestId("income-card-amount")).toHaveText("R$ 6.000,00");
  await tabUntil(page, "split-consent-accept");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("toast")).toHaveText(
    "Sua renda do perfil passa a contar nesta Divisão.",
  );
  await tabUntil(page, "split-visibility-proportion");
  await page.keyboard.press("ArrowDown");
  await expect(page.getByTestId("split-visibility-amount")).toBeChecked();
  await expect(page.getByTestId("toast")).toHaveText("Preferência salva.");

  // The expense marked "Só minha" in "Mais opções" (T4): the radio group "De quem é" is one Tab
  // stop and the arrows choose inside it.
  await page.goto("/inicio");
  await expect(page.getByTestId("fab-add")).toBeVisible();
  await tabUntil(page, "fab-add");
  await page.keyboard.press("Enter");
  // Intent 261215 (FR2.1, FR2.2): the sheet takes the focus; Tab reaches the amount.
  await expect(page.getByRole("dialog", { name: "Novo gasto" })).toBeFocused();
  await tabUntil(page, "amount-input");
  await page.keyboard.type("8000");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("category-chip-Moradia")).toBeFocused();
  await page.keyboard.press("Space");
  await tabUntil(page, "more-options");
  await page.keyboard.press("Enter");
  await tabUntil(page, "ownership-split");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("ownership-author")).toBeChecked();
  await tabUntil(page, "record-button");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");
  await expect(page.getByTestId("transaction-row").first()).toContainText("Só de Ana");
});
