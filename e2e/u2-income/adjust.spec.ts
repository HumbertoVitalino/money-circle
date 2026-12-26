import { expect, test } from "@playwright/test";
import { addSource } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import {
  expectNoViolations,
  monthField,
  monthsAgo,
  monthWord,
  openEntries,
  openMonthDialog,
} from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261206, U2 (US1.3; F1–F3; BR1.1–BR1.5, BR1.9, BR5.1, BR5.2; AC1.3.1–AC1.3.3): the amount
// of a source in one month, without changing the default of the other months.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("ajusta um mês, o mês seguinte continua no padrão, desfaz e ajusta para zero (AC1.3.1–AC1.3.3)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const month = currentMonth();
  const adjusted = monthsAgo(1);
  const account = await confirmedAccount("Ana");
  // The profile exists once she signs in for the first time.
  await signIn(page, account);
  await addSource(account.email, { startMonth: monthsAgo(2), amountCents: 500_000 });

  // AC1.3.1: the month before is adjusted; the current one keeps the default.
  await openEntries(page, adjusted);
  await expect(page.getByTestId("month-income-section-split")).toHaveText("R$ 5.000,00");
  let dialog = await openMonthDialog(page, adjusted);
  await expect(monthField(page, "Salário")).toHaveValue("5.000,00");
  await expect(monthField(page, "Salário")).toBeFocused();
  await expectNoViolations(page, "R4 padrão");
  await monthField(page, "Salário").fill("4200");
  await expect(dialog.getByTestId("month-income-adjusted-Salário")).toHaveText("ajustado");
  await expectNoViolations(page, "R4 ajustado");
  await dialog.getByTestId("month-income-save").click();
  await expect(page.getByTestId("toast")).toHaveText(`Entradas de ${monthWord(adjusted)} salvas.`);
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId("month-income-open")).toBeFocused();
  await expect(page.getByTestId("month-income-section-split")).toHaveText("R$ 4.200,00");

  await page.getByTestId("month-next").click();
  await expect(page).toHaveURL(new RegExp(`mes=${month}$`));
  await expect(page.getByTestId("month-income-section-split")).toHaveText("R$ 5.000,00");
  dialog = await openMonthDialog(page, month);
  await expect(dialog.getByTestId("month-income-adjusted-Salário")).toHaveCount(0);
  await dialog.getByTestId("month-income-cancel").click();
  // Never a future month (BR5.1).
  await expect(page.getByTestId("month-next")).toHaveAttribute("aria-disabled", "true");

  // AC1.3.2: "Voltar ao padrão" brings the default back.
  await openEntries(page, adjusted);
  dialog = await openMonthDialog(page, adjusted);
  await expect(monthField(page, "Salário")).toHaveValue("4.200,00");
  await dialog.getByTestId("month-income-reset-Salário").click();
  await expect(monthField(page, "Salário")).toHaveValue("5.000,00");
  await dialog.getByTestId("month-income-save").click();
  await expect(page.getByTestId("toast")).toHaveText(`Entradas de ${monthWord(adjusted)} salvas.`);
  await expect(page.getByTestId("month-income-section-split")).toHaveText("R$ 5.000,00");

  // AC1.3.3: zero is a valid amount of the month.
  dialog = await openMonthDialog(page, adjusted);
  await monthField(page, "Salário").fill("0");
  await dialog.getByTestId("month-income-save").click();
  await expect(page.getByTestId("toast")).toHaveText(`Entradas de ${monthWord(adjusted)} salvas.`);
  await expect(page.getByTestId("month-income-section-split")).toHaveText("R$ 0,00");

  // BR1.1: above the maximum, nothing is sent and the line says why.
  dialog = await openMonthDialog(page, adjusted);
  await monthField(page, "Salário").fill("10000000");
  await dialog.getByTestId("month-income-save").click();
  await expect(dialog).toContainText("Informe um valor entre R$ 0,00 e R$ 9.999.999,99");
  await expect(monthField(page, "Salário")).toHaveAttribute("aria-invalid", "true");
  await expectNoViolations(page, "R4 com erro na linha");
});

test("sem fontes, R4 leva para as fontes (BR5.2)", async ({ page }) => {
  const account = await confirmedAccount("Bia");
  await signIn(page, account);
  await openEntries(page);
  const dialog = await openMonthDialog(page, currentMonth());
  await expect(dialog.getByTestId("month-income-empty")).toHaveText(
    /Configure seus rendimentos primeiro/,
  );
  await expect(dialog.getByTestId("month-income-sources-link")).toHaveAttribute(
    "href",
    "/perfil/rendimentos",
  );
  await expectNoViolations(page, "R4 vazio");
});
