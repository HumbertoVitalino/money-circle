import { expect, test } from "@playwright/test";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261215 (FR2.1 to FR2.3): "Novo gasto" opens with the keyboard closed. The focus is on the
// sheet itself, never on a field, so the phone shows no keyboard; a tap on the amount opens the
// keyboard of digits. The other sheets keep the focus on their first field.
test.beforeEach(async ({ page }) => {
  await resetAuthAttempts();
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("Novo gasto abre sem foco em campo e o toque no valor abre o teclado (FR2)", async ({
  page,
}) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  await page.getByTestId("fab-add").click();
  const sheet = page.getByRole("dialog", { name: "Novo gasto" });
  await expect(sheet).toBeFocused();

  const inField = await page.evaluate(() => {
    const active = document.activeElement;
    return active instanceof HTMLElement && active.matches("input, textarea, select");
  });
  expect(inField, "no field has the focus, so no keyboard opens").toBe(false);
  await expect(page.getByTestId("amount-input")).not.toBeFocused();
  await expectNoViolations(page, "Novo gasto aberto sem teclado");

  // The first tap on the amount opens the keyboard (FR2.3).
  await page.getByTestId("amount-input").click();
  await expect(page.getByTestId("amount-input")).toBeFocused();
  await expect(page.getByTestId("amount-input")).toHaveAttribute("inputmode", "numeric");

  // Escape closes it, and the focus goes back to the button that opened it.
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(page.getByTestId("fab-add")).toBeFocused();
});
