import AxeBuilder from "@axe-core/playwright";
import { waitForAnimations } from "../support/animations";
import { expect, test, type Page } from "@playwright/test";
import { signUpAndConfirm } from "../support/account";

// NFR8.1: no WCAG 2.1 AA violation found by axe on the U1 screens.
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

for (const scheme of ["light", "dark"] as const) {
  test(`telas da U1 sem violação AA no tema ${scheme === "light" ? "claro" : "escuro"}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });

    await page.goto("/entrar");
    await expectNoViolations(page, "entrar");

    await page.goto("/criar-conta");
    await page.getByTestId("signup-email").fill("ana@");
    await page.getByTestId("signup-password").focus();
    await expect(page.getByText("Digite um email válido")).toBeVisible();
    await expectNoViolations(page, "criar conta com erro");

    await signUpAndConfirm(page);
    await expectNoViolations(page, "início vazio");

    await page.getByTestId("fab-add").click();
    await expect(page.getByTestId("quick-add")).toBeVisible();
    await expectNoViolations(page, "registro rápido");
    await page.getByTestId("amount-input").fill("50,00");
    await page.getByTestId("category-chip-Alimentação").click();
    await page.getByTestId("record-button").click();
    await expect(page.getByTestId("transaction-row").first()).toBeVisible();
    await expectNoViolations(page, "início com lançamento");

    await page.getByTestId("profile-link").click();
    await expect(page.getByTestId("profile-details")).toBeVisible();
    await expectNoViolations(page, "perfil");
  });
}
