import { expect, type Page, test } from "@playwright/test";
import { signUpAndConfirm } from "../support/account";

// U2 end to end (F2–F6, AC2.8.1–AC2.8.3, AC2.7.2, NFR9.7): the categories screen and what it
// changes in the quick record.

async function openCategories(page: Page) {
  await page.getByTestId("profile-link").click();
  await page.getByTestId("profile-item-categories").click();
  await expect(page).toHaveURL(/\/perfil\/categorias$/);
  await expect(page.getByTestId("new-category-button")).toBeVisible();
}

async function backHome(page: Page) {
  await page.getByTestId("back-link").click();
  await expect(page).toHaveURL(/\/inicio$/);
}

async function create(page: Page, name: string) {
  await page.getByTestId("new-category-button").click();
  await page.getByTestId("category-name-input").fill(name);
  await page.getByTestId("category-save").click();
}

/** The chips of the quick record, in the order shown. */
const chips = (page: Page) => page.locator('[data-testid^="category-chip-"]');

async function openQuickRecord(page: Page) {
  await page.getByTestId("fab-add").click();
  // Intent 261215 (FR2.1): the sheet opens with the keyboard closed, the focus on itself.
  await expect(page.getByRole("dialog", { name: "Novo gasto" })).toBeFocused();
}

test("criar, repetir, arquivar, restaurar e renomear, com o efeito no registro", async ({
  page,
}) => {
  await signUpAndConfirm(page);
  await openCategories(page);

  await create(page, "Pet");
  await expect(page.getByTestId("toast")).toHaveText("Categoria criada.");
  await expect(page.getByTestId("category-row-expense-Pet")).toBeVisible();

  await create(page, "pet");
  await expect(page.getByText("Essa categoria já existe")).toBeVisible();
  await expect(page.getByTestId("category-name-input")).toHaveValue("pet");
  await page.getByTestId("category-cancel").click();

  await page.getByTestId("category-actions-expense-Pet").click();
  await page.getByTestId("category-menu-archive").click();
  await expect(page.getByTestId("categories-archived-expense")).toHaveText("Arquivadas (1)");
  await expect(page.getByTestId("category-row-expense-Pet")).toHaveCount(0);

  // Archived: it is not offered by the quick record.
  await backHome(page);
  await openQuickRecord(page);
  await page.getByTestId("category-more").click();
  await expect(page.getByTestId("category-chip-Outras")).toBeVisible();
  await expect(page.getByTestId("category-chip-Pet")).toHaveCount(0);
  await page.keyboard.press("Escape");

  await openCategories(page);
  await create(page, "PET");
  await expect(
    page.getByText("Essa categoria já existe. Ela está arquivada: restaure-a."),
  ).toBeVisible();
  await page.getByTestId("category-cancel").click();
  await page.getByTestId("categories-archived-expense").click();
  await page.getByTestId("category-restore-expense-Pet").click();
  await expect(page.getByTestId("category-row-expense-Pet")).toBeVisible();

  await page.getByTestId("category-actions-expense-Lazer").click();
  await page.getByTestId("category-menu-rename").click();
  await page.getByTestId("category-name-input").fill("Passeios");
  await page.getByTestId("category-save").click();
  await expect(page.getByTestId("category-row-expense-Passeios")).toBeVisible();

  // "Pet" is in the quick record; once used, it comes first (FR3.4).
  await backHome(page);
  await openQuickRecord(page);
  await page.getByTestId("category-more").click();
  await expect(page.getByTestId("category-chip-Passeios")).toBeVisible();
  await page.getByTestId("amount-input").fill("50,00");
  await page.getByTestId("category-chip-Pet").click();
  await page.getByTestId("record-button").click();
  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");
  await expect(page.getByTestId("transaction-row").first()).toContainText("Pet");

  // The next opening, without reloading, already brings the new order.
  await expect(async () => {
    await page.keyboard.press("Escape");
    await openQuickRecord(page);
    await expect(chips(page).first()).toHaveText("Pet", { timeout: 500 });
  }).toPass();
  await expect(chips(page)).toHaveText(["Pet", "Alimentação", "Mercado", "Transporte", "Moradia"]);
});

test("envio sem rede mantém o nome digitado (NFR9.7)", async ({ page }) => {
  await signUpAndConfirm(page);
  await openCategories(page);

  let cut = true;
  await page.route("**/perfil/categorias", async (route) => {
    const request = route.request();
    if (cut && request.method() === "POST" && request.headers()["next-action"]) {
      return route.abort("internetdisconnected");
    }
    return route.continue();
  });

  await create(page, "Viagem");
  await expect(page.getByText("Algo deu errado. Tente de novo.")).toBeVisible();
  await expect(page.getByTestId("category-name-input")).toHaveValue("Viagem");
  await expect(page.getByTestId("category-save")).toHaveText("Salvar");

  cut = false;
  await page.getByTestId("category-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Categoria criada.");
  await page.reload();
  await expect(page.getByTestId("category-row-expense-Viagem")).toHaveCount(1);
});
