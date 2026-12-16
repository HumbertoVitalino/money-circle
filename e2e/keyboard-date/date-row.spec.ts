import { expect, type Page, test } from "@playwright/test";
import { todayInSaoPaulo } from "../support/account";
import { openQuickAdd, previousMonth, recordAndWait } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261215 (FR3.1 to FR3.4): "Novo gasto" shows the date on its own "Quando" line, with
// "Hoje" chosen, "Ontem" one tap away and "Outra data" opening the calendar; the date chosen is the
// one recorded, and the list shows the expense on that day.
test.beforeEach(async ({ page }) => {
  await resetAuthAttempts();
  await page.emulateMedia({ reducedMotion: "reduce" });
});

/** The civil day before `iso`, in UTC arithmetic so no time zone moves it. */
function dayBefore(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day - 1)).toISOString().slice(0, 10);
}

/** Opens Lançamentos in the month of `date` and returns the label of its day group. */
async function dayGroupOf(page: Page, date: string) {
  await page.goto(`/inicio?mes=${date.slice(0, 7)}`);
  await expect(page.getByTestId("transaction-row").first()).toBeVisible();
  return page.getByTestId("day-label");
}

test("Quando à vista: Hoje escolhido, Ontem grava a véspera (FR3.1, FR3.2, FR3.4)", async ({
  page,
}) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account);
  const today = todayInSaoPaulo();
  const yesterday = dayBefore(today);

  await openQuickAdd(page);
  const when = page.getByRole("group", { name: "Quando" });
  await expect(when).toBeVisible();
  await expect(when.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "true");
  await expect(when.getByRole("button", { name: "Ontem" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.getByTestId("record-date")).toHaveValue(today);
  await expectNoViolations(page, "Novo gasto com a linha Quando");

  await page.getByTestId("amount-input").fill("18,00");
  await page.getByTestId("category-chip-Alimentação").click();
  await when.getByRole("button", { name: "Ontem" }).click();
  await expect(when.getByRole("button", { name: "Ontem" })).toHaveAttribute("aria-pressed", "true");
  await expect(when.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("record-date")).toHaveValue(yesterday);
  await recordAndWait(page);

  const labels = await dayGroupOf(page, yesterday);
  await expect(labels).toHaveText(["Ontem"]);
  await expect(page.getByTestId("transaction-row")).toContainText(["R$ 18,00"]);
});

test("Outra data grava o dia escolhido no calendário, e Hoje volta ao dia de hoje (FR3.3)", async ({
  page,
}) => {
  const account = await confirmedAccount("Beto");
  await signIn(page, account);
  const chosen = `${previousMonth()}-15`;

  await openQuickAdd(page);
  const when = page.getByRole("group", { name: "Quando" });
  // The calendar of the phone writes the day in the field of "Outra data".
  await page.getByTestId("record-date").fill(chosen);
  await expect(when.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "false");
  await expect(when.getByRole("button", { name: "Ontem" })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.getByTestId("record-date-label")).toContainText("15 de");
  await expectNoViolations(page, "Novo gasto com outra data");

  // "Hoje" takes the date back to today, and "Outra data" again to the chosen day.
  await when.getByRole("button", { name: "Hoje" }).click();
  await expect(page.getByTestId("record-date")).toHaveValue(todayInSaoPaulo());
  await page.getByTestId("record-date").fill(chosen);

  await page.getByTestId("amount-input").fill("27,00");
  await page.getByTestId("category-chip-Alimentação").click();
  await recordAndWait(page);

  const labels = await dayGroupOf(page, chosen);
  await expect(labels).toHaveText([`15/${chosen.slice(5, 7)}`]);
  await expect(page.getByTestId("transaction-row")).toContainText(["R$ 27,00"]);
});
