import { expect, test } from "@playwright/test";
import { todayInSaoPaulo } from "../support/account";
import { monthName, sharedOrganizer, signedInMembers } from "../support/income-split";
import {
  cardToast,
  currentMonth,
  openMoreOptions,
  openQuickAdd,
  recordAndWait,
} from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";
import { monthFromNow } from "../support/overview";

// Intent 261209 (FR3.1 to FR3.5, FR3.7, NFR2): the Início and the Resumo go on to future months up
// to the last installment, mark them "Futuro", record a bill there by default, and the Divisão
// opened with a future month in the address shows the current month without an error (FR3.3).
test.beforeEach(async () => {
  await resetAuthAttempts();
});

/** The quick record's default date in `month`: today's day, or the month's last day (FR3.5). */
function defaultDateIn(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const day = Math.min(Number(todayInSaoPaulo().slice(8, 10)), lastDay);
  return `${month}-${String(day).padStart(2, "0")}`;
}

/** "dd/mm" as the list and the quick record show a date. */
const dayMonth = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

test("avança até a última parcela, lança uma conta no mês seguinte e confere o Resumo (FR3)", async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);
  // A shared organizer with two members, so the Divisão tab is there (FR3.3).
  await sharedOrganizer([ana!.account.email, rafa!.account.email]);
  await page.goto("/inicio");
  await expect(page.getByTestId("organizer-name")).toHaveText("Casa");
  const next = monthFromNow(1);
  const last = monthFromNow(2);

  // A purchase in 3 installments; closing on the 31st puts the first one in this month (BR17.2).
  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("300,00");
  await openMoreOptions(page);
  await page.getByTestId("record-installments").check();
  await expect(page.getByTestId("card-dialog")).toBeVisible();
  await page.getByTestId("card-name-input").fill("Nubank");
  await page.getByTestId("card-closing-day-input").fill("31");
  await page.getByTestId("card-save").click();
  await expect(page.getByTestId("card-dialog")).toBeHidden();
  await page.getByTestId("installment-count").selectOption("3");
  await page.getByTestId("category-chip-Mercado").click();
  // Work 261209-usability-quick-wins (FR1.1): the toast names the invoice of the first one.
  await recordAndWait(page, cardToast(currentMonth(), 3));

  // FR3.1, FR3.7: ">" goes on to the next month, marked "Futuro", then to the last installment.
  await expect(page.getByTestId("month-future")).toHaveCount(0);
  await page.getByTestId("month-next").click();
  await expect(page).toHaveURL(new RegExp(`/inicio\\?mes=${next}$`));
  await expect(page.getByTestId("month-future")).toHaveText("Futuro");
  await page.getByTestId("month-next").click();
  await expect(page).toHaveURL(new RegExp(`/inicio\\?mes=${last}$`));
  await expect(page.getByTestId("transaction-row").first()).toContainText("3/3");
  const arrow = page.getByTestId("month-next");
  await expect(arrow).toHaveAttribute("aria-disabled", "true");
  await expect(arrow).toHaveAccessibleName("Próximo mês, indisponível");
  // Still focusable, it goes nowhere.
  await arrow.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/inicio\\?mes=${last}$`));
  await expectNoViolations(page, "Início num mês futuro");

  // FR3.2: a month after the limit in the address goes back to the current month.
  await page.goto(`/inicio?mes=${monthFromNow(5)}`);
  await expect(page.getByTestId("month-future")).toHaveCount(0);
  await expect(page.getByTestId("month-title")).toContainText(
    new RegExp(monthName(currentMonth()), "i"),
  );

  // FR3.5: in the next month the quick record starts with a date of that month.
  await page.goto(`/inicio?mes=${next}`);
  await expect(page.getByTestId("month-future")).toHaveText("Futuro");
  const date = defaultDateIn(next);
  await openQuickAdd(page);
  // Intent 261215 (FR3.1, FR3.5): the date on the Quando line, the organizer apart from it.
  await expect(page.getByTestId("record-date")).toHaveValue(date);
  await expect(page.getByTestId("quick-add-context")).toHaveText("Casa");
  await page.getByTestId("amount-input").fill("50,00");
  await page.getByTestId("category-chip-Moradia").click();
  // Work 261209-usability-quick-wins (FR6.2): the chip remembers the Nubank of the purchase above;
  // the bill goes without a card.
  await expect(page.getByTestId("record-card")).toHaveValue(/[0-9a-f-]{36}/);
  await page.getByTestId("record-card").selectOption("");
  await recordAndWait(page);
  await expect(page.getByTestId("day-label").first()).toHaveText(dayMonth(date));
  await expect(page.getByTestId("balance-expense")).toHaveText("R$ 150,00");

  // The Resumo of the next month: the installment and the bill (FR3.1).
  await page.getByTestId("tab-summary").click();
  await expect(page).toHaveURL(new RegExp(`/resumo\\?mes=${next}$`));
  await expect(page.getByTestId("month-future")).toHaveText("Futuro");
  await expect(page.getByTestId("balance-expense")).toHaveText("R$ 150,00");
  await expect(page.getByTestId("category-bar").first()).toBeVisible();
  await expectNoViolations(page, "Resumo num mês futuro");

  // FR3.3: the Divisão opened from a future month shows the current month, without an error.
  await page.goto(`/divisao?mes=${next}`);
  await expect(page.getByTestId("split-panel")).toBeVisible();
  await expect(page.getByTestId("month-title")).toContainText(
    new RegExp(monthName(currentMonth()), "i"),
  );
  await expect(page.getByTestId("month-future")).toHaveCount(0);
  await expect(page.getByTestId("error-state")).toHaveCount(0);
  await expect(page.getByTestId("month-next")).toHaveAttribute("aria-disabled", "true");
  await expectNoViolations(page, "Divisão aberta com um mês futuro");
  await rafa!.close();
});
