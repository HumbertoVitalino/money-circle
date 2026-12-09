import { expect, type Locator, type Page, test } from "@playwright/test";
import { addSource } from "../support/income-split";
import { currentMonth, openQuickAdd } from "../support/ledger";
import {
  expectNoViolations,
  monthField,
  openEntries,
  openMonthDialog,
} from "../support/month-income";
import {
  confirmedAccount,
  createOrganizer,
  openMembers,
  resetAuthAttempts,
  signIn,
} from "../support/organizers";

// Intent 261209 (FR2.1 to FR2.3, NFR2): with the phone's keyboard open the visible area is about
// 412 x 400. The screen is reduced to that size, and in each main sheet the focused field and the
// save button are visible, or become visible by scrolling the sheet itself; the sheet never grows
// past the visible area.
const KEYBOARD_OPEN = { width: 412, height: 400 };
test.use({ viewport: KEYBOARD_OPEN });

test.beforeEach(async ({ page }) => {
  await resetAuthAttempts();
  await page.emulateMedia({ reducedMotion: "reduce" });
});

/** The sheet fits in the visible area, the focused field shows and the save button is reachable. */
async function expectFits(page: Page, sheet: Locator, field: Locator, save: Locator) {
  await expect(sheet).toBeVisible();
  const box = await sheet.boundingBox();
  expect(box, "the sheet is on screen").not.toBeNull();
  expect(box!.height).toBeLessThanOrEqual(KEYBOARD_OPEN.height + 1);
  await expect(field).toBeFocused();
  await expect(field).toBeInViewport();
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
  // Scrolling the sheet did not move the page behind it out of place: the field is still there.
  await field.scrollIntoViewIfNeeded();
  await expect(field).toBeInViewport();
}

test("o lançamento rápido cabe acima do teclado (FR2.1, FR2.2)", async ({ page }) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  await openQuickAdd(page);
  await expectFits(
    page,
    page.getByTestId("quick-add"),
    page.getByTestId("amount-input"),
    page.getByTestId("record-button"),
  );
  // With "Mais opções" open the sheet is taller than the visible area and scrolls inside.
  await page.getByTestId("more-options").click();
  await page.getByTestId("record-description").focus();
  await expectFits(
    page,
    page.getByTestId("quick-add"),
    page.getByTestId("record-description"),
    page.getByTestId("record-button"),
  );
  await expectNoViolations(page, "lançamento rápido com o teclado aberto");
});

test("a renda do mês mantém o campo e o Salvar visíveis (FR2.1)", async ({ page }) => {
  const account = await confirmedAccount("Beto");
  await signIn(page, account);
  await addSource(account.email, { startMonth: currentMonth(), amountCents: 500_000 });
  await openEntries(page);
  const dialog = await openMonthDialog(page, currentMonth());
  const save = dialog.getByTestId("month-income-save");
  await expectFits(page, dialog, monthField(page, "Salário"), save);
  // The footer with [Salvar] is sticky: visible without scrolling.
  await monthField(page, "Salário").focus();
  await expect(save).toBeInViewport();
  await expectNoViolations(page, "renda do mês com o teclado aberto");
});

test("a categoria cabe acima do teclado (FR2.1, FR2.2)", async ({ page }) => {
  const account = await confirmedAccount("Caio");
  await signIn(page, account);
  await page.goto("/perfil/categorias");
  await page.getByTestId("new-category-button").click();
  await expectFits(
    page,
    page.getByTestId("category-dialog"),
    page.getByTestId("category-name-input"),
    page.getByTestId("category-save"),
  );
  await expectNoViolations(page, "categoria com o teclado aberto");
});

test("o convite cabe acima do teclado (FR2.1, FR2.2)", async ({ page }) => {
  const account = await confirmedAccount("Duda");
  await signIn(page, account);
  await createOrganizer(page, "Casa");
  await openMembers(page);
  await page.getByTestId("invite-button").click();
  const field = page.getByTestId("invite-email-input");
  await field.focus();
  await expectFits(page, page.getByTestId("invite-dialog"), field, page.getByTestId("invite-send"));
  await expectNoViolations(page, "convite com o teclado aberto");
});
