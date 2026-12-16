import AxeBuilder from "@axe-core/playwright";
import { waitForAnimations } from "../support/animations";
import { devices, expect, type Page, test } from "@playwright/test";
import { signUpAndConfirm } from "../support/account";

// NFR8.2: no WCAG 2.1 AA violation on the categories screen and the quick record with "Mais",
// and the whole flow with the keyboard only. NFR7.6: no name and no identifier in a URL.
// Keyboard use is checked on a desktop browser, as in U1.
test.use({ ...devices["Desktop Chrome"] });

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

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

// The panel gained blocks in intent 261206 (balance, cards, savings, VR/VA), so from where the
// focus starts it can take more than 40 presses to cycle back to the header: 80, as in e2e/u3-ownership.
async function tabUntil(page: Page, testId: string, key: "Tab" | "Shift+Tab" = "Tab") {
  const target = page.getByTestId(testId);
  await expect(target).toBeVisible();
  for (
    let i = 0;
    i < 80 && !(await target.evaluate((el) => el === document.activeElement));
    i += 1
  ) {
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

for (const scheme of ["light", "dark"] as const) {
  test(`categorias sem violação AA no tema ${scheme === "light" ? "claro" : "escuro"}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await signUpAndConfirm(page);
    await page.getByTestId("profile-link").click();
    await expect(page.getByTestId("profile-item-categories")).toBeVisible();
    await expectNoViolations(page, "perfil com categorias");

    await page.getByTestId("profile-item-categories").click();
    await expect(page.getByTestId("new-category-button")).toBeVisible();
    await expectNoViolations(page, "categorias");

    await page.getByTestId("category-actions-expense-Lazer").click();
    await expect(page.getByRole("menu")).toBeVisible();
    await expectNoViolations(page, "menu de ações");
    await page.getByTestId("category-menu-archive").click();
    await page.getByTestId("categories-archived-expense").click();
    await expect(page.getByTestId("category-restore-expense-Lazer")).toBeVisible();
    await expectNoViolations(page, "arquivadas abertas");

    await page.getByTestId("new-category-button").click();
    await page.getByTestId("category-save").click();
    await expect(page.getByText("Informe um nome")).toBeVisible();
    await expectNoViolations(page, "diálogo com erro");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("new-category-button")).toBeFocused();

    await page.getByTestId("back-link").click();
    await page.getByTestId("fab-add").click();
    await page.getByTestId("category-more").click();
    await expectNoViolations(page, "registro rápido com Mais");
  });
}

test("criar, renomear, arquivar e restaurar só com o teclado, sem nome nas URLs", async ({
  page,
}) => {
  await signUpAndConfirm(page);
  const urls: string[] = [];
  page.on("request", (request) => urls.push(request.url()));
  page.on("framenavigated", (frame) => urls.push(frame.url()));

  await tabUntil(page, "profile-link");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("profile-item-categories")).toBeVisible();
  await tabUntil(page, "profile-item-categories");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("new-category-button")).toBeVisible();

  await tabUntil(page, "new-category-button");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("category-name-input")).toBeFocused();
  await page.keyboard.type("Jardim secreto");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("category-row-expense-Jardim secreto")).toBeVisible();
  await expect(page.getByTestId("new-category-button")).toBeFocused();

  await tabUntil(page, "category-actions-expense-Jardim secreto", "Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("category-menu-rename")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("category-name-input")).toBeFocused();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("Horta secreta");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("category-actions-expense-Horta secreta")).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(page.getByTestId("category-menu-rename")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  // The menu moves the focus on the next tick: wait for it, as a person would see it.
  await expect(page.getByTestId("category-menu-archive")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("categories-archived-expense")).toBeFocused();
  await expect(page.getByTestId("category-row-expense-Horta secreta")).toHaveCount(0);

  await page.keyboard.press("Enter");
  await expect(page.getByTestId("categories-archived-expense")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await tabUntil(page, "category-restore-expense-Horta secreta");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("category-actions-expense-Horta secreta")).toBeFocused();

  expect(urls.length).toBeGreaterThan(0);
  for (const url of urls) {
    const decoded = decodeURIComponent(url);
    expect(decoded).not.toMatch(/secret[oa]|Jardim|Horta/i);
    expect(decoded).not.toMatch(UUID);
  }
});
