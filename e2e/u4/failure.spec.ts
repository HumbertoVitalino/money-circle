import { expect, type Page, test } from "@playwright/test";
import { openQuickAdd, recordAndWait } from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// NFR9.20: with the network cut while saving the edit or a card, what was typed stays and
// "Tentar de novo" sends it once the network is back.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

/** Cuts the Server Actions of the pages matching `path` while `state.cut` is true. */
async function cutActions(page: Page, path: string, state: { cut: boolean }) {
  await page.route(path, async (route) => {
    const request = route.request();
    if (state.cut && request.method() === "POST" && request.headers()["next-action"]) {
      return route.abort("internetdisconnected");
    }
    return route.continue();
  });
}

test("rede cortada ao salvar a edição mantém o que foi digitado", async ({ page }) => {
  const account = await confirmedAccount("Duda");
  await signIn(page, account);
  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("80,00");
  await page.getByTestId("category-chip-Mercado").click();
  await recordAndWait(page);
  await page.getByTestId("transaction-row").first().click();

  const state = { cut: true };
  await cutActions(page, "**/lancamentos/*", state);
  await page.getByTestId("edit-description").fill("Feira da semana");
  await page.getByTestId("edit-save").click();
  await expect(page.getByTestId("edit-error")).toHaveText(
    "Não foi possível salvar. Seu lançamento continua aqui.",
  );
  await expect(page.getByTestId("edit-description")).toHaveValue("Feira da semana");

  state.cut = false;
  await page.getByTestId("edit-retry").click();
  await expect(page).toHaveURL(/\/inicio$/);
  await expect(page.getByTestId("transaction-row").first()).toContainText("Feira da semana");
});

test("rede cortada ao salvar o cartão mantém o que foi digitado", async ({ page }) => {
  const account = await confirmedAccount("Eva");
  await signIn(page, account);
  // Intent 261206, U5: the cards have their own screen, R10.
  await page.goto("/cartoes");

  const state = { cut: true };
  await cutActions(page, "**/cartoes", state);
  await page.getByTestId("new-card-button").click();
  await page.getByTestId("card-name-input").fill("Inter");
  await page.getByTestId("card-closing-day-input").fill("20");
  await page.getByTestId("card-save").click();
  await expect(page.getByTestId("card-dialog-error")).toBeVisible();
  await expect(page.getByTestId("card-name-input")).toHaveValue("Inter");
  await expect(page.getByTestId("card-closing-day-input")).toHaveValue("20");

  state.cut = false;
  await page.getByTestId("card-dialog-retry").click();
  await expect(page.getByTestId("card-row-Inter")).toContainText("fecha dia 20");
  await page.reload();
  await expect(page.getByTestId("card-row-Inter")).toHaveCount(1);
});
