import { devices, expect, type Page, test } from "@playwright/test";
import { addSource, giveConsent, sharedOrganizer } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import {
  expectNoViolations,
  monthField,
  monthsAgo,
  monthWord,
  openEntries,
} from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261206, U2 (NFR6.2; F2–F4; BR5.1–BR5.3): adjusting a month, going back to the default
// and adding a one-off income only with the keyboard, with axe on each state of R4.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

async function tabUntil(page: Page, testId: string) {
  const target = page.getByTestId(testId);
  for (
    let i = 0;
    i < 60 && !(await target.evaluate((el) => el === document.activeElement));
    i += 1
  ) {
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

async function openWithKeyboard(page: Page, month: string) {
  await tabUntil(page, "month-income-open");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: `Entradas de ${monthWord(month)}` })).toBeVisible();
  // The focus opens on the first field (interaction-spec).
  await expect(monthField(page, "Salário")).toBeFocused();
}

// The context options of the desktop preset; the browser choice cannot change in a describe group.
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["Desktop Chrome"];

test.describe("só com o teclado", () => {
  test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

  test("ajusta, volta ao padrão e lança uma entrada avulsa (F2, F3, F4; NFR6.2)", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const month = currentMonth();
    const account = await confirmedAccount("Lia");
    // The profile exists once she signs in for the first time.
    await signIn(page, account);
    await addSource(account.email, { startMonth: monthsAgo(1), amountCents: 500_000 });
    const casa = await sharedOrganizer([account.email]);
    await giveConsent(casa, account.email);
    await openEntries(page);

    // F2: the amount of this month only, with the notice of Casa tied to Salvar.
    await openWithKeyboard(page, month);
    await expectNoViolations(page, "R4 padrão, com o aviso de recálculo");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("4500");
    await expect(page.getByTestId("month-income-adjusted-Salário")).toBeVisible();
    await expectNoViolations(page, "R4 ajustado");
    await tabUntil(page, "month-income-save");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("toast")).toHaveText(`Entradas de ${monthWord(month)} salvas.`);
    await expect(page.getByTestId("month-income-open")).toBeFocused();
    await expect(page.getByTestId("month-income-section-split")).toHaveText("R$ 4.500,00");

    // F3: "Voltar ao padrão".
    await openWithKeyboard(page, month);
    await tabUntil(page, "month-income-reset-Salário");
    await page.keyboard.press("Enter");
    await expect(monthField(page, "Salário")).toHaveValue("5.000,00");
    await tabUntil(page, "month-income-save");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("toast")).toHaveText(`Entradas de ${monthWord(month)} salvas.`);
    await expect(page.getByTestId("month-income-section-split")).toHaveText("R$ 5.000,00");

    // F4: a one-off income; R5 closes and R4 shows it.
    await openWithKeyboard(page, month);
    await tabUntil(page, "month-income-add-one-off");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: "Entrada avulsa" })).toBeVisible();
    await expectNoViolations(page, "R5");
    await tabUntil(page, "amount-input");
    await page.keyboard.type("9000");
    await tabUntil(page, "one-off-description-input");
    await page.keyboard.type("Venda");
    await tabUntil(page, "one-off-save");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("toast")).toHaveText("Entrada lançada.");
    await expect(page.getByTestId("month-income-one-off-Venda")).toBeVisible();
    await expectNoViolations(page, "R4 com entrada avulsa");

    // Esc closes R4 without saving, and the focus goes back to [Abrir].
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("month-income-dialog")).toBeHidden();
    await expect(page.getByTestId("month-income-open")).toBeFocused();
    await expect(page.getByTestId("month-income-section-total")).toHaveText("R$ 5.090,00");
  });
});
