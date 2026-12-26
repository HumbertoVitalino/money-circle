import { expect, test } from "@playwright/test";
import { signUpAndConfirm } from "../support/account";

// NFR9.1, BR4.6: with the network cut while recording, the form keeps what was typed and the
// same idempotency key; the next "Registrar" records once.
test("rede cortada no registro mantém os campos e a mesma chave", async ({ page }) => {
  await signUpAndConfirm(page);
  await page.getByTestId("fab-add").click();
  await page.getByTestId("amount-input").fill("50,00");
  await page.getByTestId("category-chip-Mercado").click();

  const keys: string[] = [];
  const keyOf = (body: string | null) => /"idempotencyKey":"([0-9a-f-]{36})"/.exec(body ?? "")?.[1];
  let cut = true;
  await page.route("**/inicio", async (route) => {
    const request = route.request();
    if (request.method() === "POST" && request.headers()["next-action"]) {
      const key = keyOf(request.postData());
      if (key) keys.push(key);
      if (cut) return route.abort("internetdisconnected");
    }
    return route.continue();
  });

  await page.getByTestId("record-button").click();
  await expect(page.getByTestId("quick-add-error")).toBeVisible();
  await expect(page.getByTestId("amount-input")).toHaveValue("50,00");
  await expect(page.getByTestId("category-chip-Mercado")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("record-button")).toHaveText("Registrar");

  cut = false;
  await page.getByTestId("record-button").click();
  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");

  expect(keys).toHaveLength(2);
  expect(keys[1]).toBe(keys[0]);
  await page.reload();
  await expect(page.getByTestId("transaction-row")).toHaveCount(1);
});
