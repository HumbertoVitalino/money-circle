import { expect, test } from "@playwright/test";
import { setStartingWealth } from "../support/balance";
import { currentMonth } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261206, U6 (NFR6.8): R13 without axe violations in the light and dark themes, and
// creating, investing and redeeming only with the keyboard.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

for (const scheme of ["light", "dark"] as const) {
  test(`Investimentos sem violações no tema ${scheme === "light" ? "claro" : "escuro"}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    const account = await confirmedAccount("Bia");
    await signIn(page, account);
    await setStartingWealth(account.email, 100_000, currentMonth());
    await page.goto("/investimentos");
    await expect(page.getByTestId("savings-empty")).toBeVisible();
    await expectNoViolations(page, `R13 vazia (${scheme})`);
    await page.getByTestId("savings-new").click();
    await page.getByTestId("savings-box-name").fill("Viagem");
    await expectNoViolations(page, `Nova caixinha (${scheme})`);
    await page.getByTestId("savings-box-save").click();
    await expect(page.getByTestId("savings-box-Viagem")).toBeVisible();
    await expectNoViolations(page, `R13 com caixinha (${scheme})`);
  });
}

test("cria, aplica e resgata só com o teclado", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const account = await confirmedAccount("Caio");
  await signIn(page, account);
  await setStartingWealth(account.email, 100_000, currentMonth());
  await page.goto("/investimentos");
  // The buttons answer the keyboard once the screen is hydrated.
  await page.waitForLoadState("networkidle");

  await page.getByTestId("savings-new").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("savings-box-name")).toBeFocused();
  await page.keyboard.type("Reserva");
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("amount-input")).toBeFocused();
  await page.keyboard.type("10000");
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("savings-box-save")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("savings-value-Reserva")).toHaveText("R$ 100,00");
  // The focus goes back to whoever opened the dialog (NFR8.4).
  await expect(page.getByTestId("savings-new")).toBeFocused();

  await page.getByTestId("savings-invest-Reserva").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("amount-input")).toBeFocused();
  await page.keyboard.type("5000");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("savings-value-Reserva")).toHaveText("R$ 150,00");

  await page.getByTestId("savings-redeem-Reserva").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("amount-input")).toBeFocused();
  await page.keyboard.type("3000");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("savings-value-Reserva")).toHaveText("R$ 120,00");
});
