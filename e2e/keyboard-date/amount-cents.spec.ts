import { expect, test } from "@playwright/test";
import { openQuickAdd, recordAndWait } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261215 (FR5.1 to FR5.3): the amount works as in the banking apps. The keyboard is of
// digits only, each digit enters from the right into the cents, Backspace takes the last digit
// away, and a digit past R$ 9.999.999,99 is ignored. Typing 1, 2, 5 and 0 records R$ 12,50.
test.beforeEach(async ({ page }) => {
  await resetAuthAttempts();
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("1, 2, 5 e 0 viram R$ 12,50 e o gasto é gravado com esse valor (FR5)", async ({ page }) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  await openQuickAdd(page);
  const amount = page.getByTestId("amount-input");
  await expect(amount).toHaveAttribute("inputmode", "numeric");

  const steps: [string, string][] = [
    ["1", "0,01"],
    ["2", "0,12"],
    ["5", "1,25"],
    ["0", "12,50"],
  ];
  for (const [digit, shown] of steps) {
    await page.keyboard.type(digit);
    await expect(amount).toHaveValue(shown);
  }

  // Backspace takes the last digit away, and the digit comes back.
  await page.keyboard.press("Backspace");
  await expect(amount).toHaveValue("1,25");
  await page.keyboard.type("0");
  await expect(amount).toHaveValue("12,50");
  await expectNoViolations(page, "Novo gasto com o valor em centavos");

  await page.getByTestId("category-chip-Alimentação").click();
  await recordAndWait(page);
  await expect(page.getByTestId("transaction-row").first()).toContainText("R$ 12,50");
  await expect(page.getByTestId("balance-expense")).toHaveText("R$ 12,50");
});

test("um dígito além de R$ 9.999.999,99 é ignorado (FR5.3)", async ({ page }) => {
  const account = await confirmedAccount("Beto");
  await signIn(page, account);
  await openQuickAdd(page);
  const amount = page.getByTestId("amount-input");
  await page.keyboard.type("9999999999");
  await expect(amount).toHaveValue("9.999.999,99");
  await page.keyboard.press("Backspace");
  await expect(amount).toHaveValue("999.999,99");
});
