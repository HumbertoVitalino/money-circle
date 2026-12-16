import { expect, test } from "@playwright/test";
import { setStartingWealth } from "../support/balance";
import { currentMonth } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261206, U7 (NFR6.9): R14 and its dialogs without axe violations in the light and dark
// themes, and creating a benefit, recharging and choosing "Pago com" only with the keyboard.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

for (const scheme of ["light", "dark"] as const) {
  test(`VR/VA sem violações no tema ${scheme === "light" ? "claro" : "escuro"}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    const account = await confirmedAccount("Bia");
    await signIn(page, account);
    await setStartingWealth(account.email, 100_000, currentMonth());
    await page.goto("/vr-va");
    await expect(page.getByTestId("benefits-empty")).toBeVisible();
    await expectNoViolations(page, `R14 vazia (${scheme})`);
    await page.getByTestId("benefits-new").click();
    await expectNoViolations(page, `Cadastrar benefício (${scheme})`);
    await page.getByTestId("benefit-save").click();
    await expect(page.getByTestId("benefit-vr")).toBeVisible();
    await page.getByTestId("benefit-recharge-vr").click();
    await expectNoViolations(page, `Registrar recarga (${scheme})`);
    await page.getByTestId("benefit-recharge-cancel").click();
    await expectNoViolations(page, `R14 com benefício (${scheme})`);
  });
}

test("cadastra, recarrega e escolhe o Pago com só com o teclado", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const account = await confirmedAccount("Caio");
  await signIn(page, account);
  await setStartingWealth(account.email, 100_000, currentMonth());
  await page.goto("/vr-va");
  // The buttons answer the keyboard once the screen is hydrated.
  await page.waitForLoadState("networkidle");

  await page.getByTestId("benefits-new").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("benefit-dialog")).toBeVisible();
  await page.getByTestId("benefit-save").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("benefit-balance-vr")).toHaveText("R$ 0,00");

  await page.getByTestId("benefit-recharge-vr").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("amount-input")).toBeFocused();
  await page.keyboard.type("10000");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("benefit-balance-vr")).toHaveText("R$ 100,00");
  // The focus goes back to whoever opened the dialog (NFR8.4).
  await expect(page.getByTestId("benefit-recharge-vr")).toBeFocused();

  // F4 (NFR6.9): the radiogroup of "Pago com" with Tab and the arrows.
  await page.goto("/inicio");
  await page.waitForLoadState("networkidle");
  await page.getByTestId("fab-add").focus();
  await page.keyboard.press("Enter");
  // Intent 261215 (FR2.1, FR2.2): "Novo gasto" takes the focus itself; Tab reaches the amount.
  await expect(page.getByRole("dialog", { name: "Novo gasto" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByTestId("amount-input")).toBeFocused();
  await page.keyboard.type("2500");
  await page.getByTestId("paid-with-account").focus();
  await expect(page.getByTestId("paid-with-account")).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("paid-with-vr")).toBeChecked();
  await expect(page.getByTestId("paid-with-vr")).toBeFocused();
});
