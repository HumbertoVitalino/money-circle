import AxeBuilder from "@axe-core/playwright";
import { waitForAnimations } from "../support/animations";
import { devices, expect, type Page, test } from "@playwright/test";
import { currentMonth, previousMonth } from "../support/ledger";
import {
  addSource,
  giveConsent,
  openIncomeSources,
  openSplit,
  sharedOrganizer,
  shortMonth,
  signedInMembers,
} from "../support/income-split";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261206, U1 (US1.1; F1–F5; BR1.1–BR1.7; AC1.1.1–AC1.1.5): Perfil > Rendimentos, where the
// person keeps how she gets paid, each source with its default amount from a month on.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

async function expectNoViolations(page: Page, name: string) {
  await expect(page, name).toHaveTitle(/\S/);
  await waitForAnimations(page);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const summary = results.violations.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`,
  );
  expect(summary, name).toEqual([]);
}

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

/** Opens the actions menu of a source with the keyboard and chooses `item`. */
async function chooseWithKeyboard(page: Page, name: string, item: "change" | "end" | "delete") {
  await tabUntil(page, `income-source-actions-${name}`);
  await page.keyboard.press("Enter");
  const target = page.getByTestId(`income-source-menu-${item}`);
  await expect(page.getByRole("menu")).toBeVisible();
  for (let i = 0; i < 4 && !(await target.evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("ArrowDown");
  }
  await expect(target).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("income-source-dialog")).toBeVisible();
}

// The context options of the desktop preset; the browser choice cannot change in a describe group.
const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = devices["Desktop Chrome"];
const desktop = { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch };

test.describe("só com o teclado", () => {
  // Keyboard use is checked on a desktop browser, as in U1–U6 of the first delivery.
  test.use(desktop);

  test("cria duas fontes, muda o valor de uma e encerra a outra (AC1.1.1, AC1.1.2, AC1.1.4, AC1.1.5)", async ({
    page,
  }) => {
    const month = currentMonth();
    const account = await confirmedAccount("Ana");
    await signIn(page, account);

    // The way in: Perfil > Rendimentos.
    await page.goto("/perfil");
    await tabUntil(page, "profile-item-income");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/perfil\/rendimentos$/);
    await expect(page.getByTestId("income-sources-empty")).toBeVisible();

    for (const [name, amount] of [
      // Intent 261215 (FR5.2): the digits enter into the cents.
      ["Salário", "500000"],
      ["Freela", "100000"],
    ] as const) {
      await tabUntil(page, "add-income-source");
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("income-source-dialog")).toBeVisible();
      await tabUntil(page, "income-source-name-input");
      await page.keyboard.type(name);
      await tabUntil(page, "amount-input");
      await page.keyboard.type(amount);
      // The start month comes in the current month (F1).
      await expect(page.getByTestId("income-source-start-input")).toHaveValue(month);
      await tabUntil(page, "income-source-save");
      await page.keyboard.press("Enter");
      await expect(page.getByTestId("toast")).toHaveText("Fonte adicionada.");
      await expect(page.getByTestId("income-source-dialog")).toBeHidden();
    }
    // AC1.1.1, AC1.1.2: each source counts in the month, with no transaction at all.
    await expect(page.getByTestId("income-source-row-Salário")).toContainText(
      `desde ${shortMonth(month)}`,
    );
    await expect(page.getByTestId("income-sources-total")).toContainText("R$ 6.000,00");

    // AC1.1.4: the new amount counts from this month on.
    await chooseWithKeyboard(page, "Salário", "change");
    await expect(page.getByTestId("income-source-current")).toContainText("R$ 5.000,00");
    await tabUntil(page, "amount-input");
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("550000");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("toast")).toHaveText("Valor alterado a partir deste mês.");
    await expect(page.getByTestId("income-source-row-Salário")).toContainText("R$ 5.500,00");
    await expect(page.getByTestId("income-sources-total")).toContainText("R$ 6.500,00");

    // AC1.1.5: ending from next month on keeps the current month with the source.
    await chooseWithKeyboard(page, "Freela", "end");
    await tabUntil(page, "income-source-save");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("toast")).toHaveText("Fonte encerrada.");
    await expect(page.getByTestId("income-source-row-Freela")).toContainText(
      `até ${shortMonth(month)}`,
    );
    await expect(page.getByTestId("income-sources-total")).toContainText("R$ 6.500,00");
  });
});

test("recusa o valor fora da faixa, guarda os meses anteriores e exclui a fonte (AC1.1.3, AC1.1.4)", async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const past = previousMonth();
  // Beto signs in too, so his profile exists and he can share Casa with Ana.
  const [anaMember, betoMember] = await signedInMembers(page, browser, ["Ana", "Beto"]);
  const ana = anaMember!.account;
  const beto = betoMember!.account;
  await betoMember!.close();
  await addSource(ana.email, { startMonth: past, amountCents: 500_000 });

  await openIncomeSources(page);
  await expect(page.getByTestId("income-source-row-Salário")).toContainText(
    `desde ${shortMonth(past)}`,
  );
  await expectNoViolations(page, "Perfil > Rendimentos (R3)");

  // AC1.1.3: R$ 0,00 is refused at the field, keeping what was typed. Intent 261215 (FR5.3): a
  // value past R$ 9.999.999,99 can no longer be typed, the digits past the ninth are ignored.
  await page.getByTestId("add-income-source").click();
  await page.getByTestId("income-source-name-input").fill("Aluguel recebido");
  await page.getByTestId("amount-input").fill("0,00");
  await page.getByTestId("income-source-save").click();
  await expect(page.getByText("Informe um valor entre R$ 0,01 e R$ 9.999.999,99")).toBeVisible();
  await expect(page.getByTestId("income-source-name-input")).toHaveValue("Aluguel recebido");
  await page.getByTestId("amount-input").fill("99999999999");
  await expect(page.getByTestId("amount-input")).toHaveValue("9.999.999,99");
  await expectNoViolations(page, "Nova fonte com o erro do valor (R3)");
  await page.getByTestId("income-source-cancel").click();
  await expect(page.getByTestId("income-source-dialog")).toBeHidden();

  // AC1.1.4: Ana changes the amount from this month on; the month before keeps R$ 5.000,00.
  await page.getByTestId("income-source-actions-Salário").click();
  await page.getByTestId("income-source-menu-change").click();
  await expect(page.getByTestId("income-source-change-hint")).toContainText(
    "Os meses anteriores continuam com o valor que tinham.",
  );
  await page.getByTestId("amount-input").fill("5500,00");
  await page.getByTestId("income-source-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Valor alterado a partir deste mês.");

  // The Divisão of a shared organizer shows the profile income of each month.
  const casa = await sharedOrganizer([ana.email, beto.email]);
  await giveConsent(casa, ana.email);
  await openSplit(page, past);
  await expect(page.getByTestId("income-card-amount")).toHaveText("R$ 5.000,00");
  await openSplit(page);
  await expect(page.getByTestId("income-card-amount")).toHaveText("R$ 5.500,00");

  // F4: deleting warns with the impact, and the list is empty again.
  await openIncomeSources(page);
  await page.getByTestId("income-source-actions-Salário").click();
  await page.getByTestId("income-source-menu-delete").click();
  const dialog = page.getByTestId("income-source-delete-dialog");
  await expect(dialog).toBeVisible();
  await expectNoViolations(page, "confirmação de excluir a fonte (F4)");
  await page.getByTestId("income-source-delete-dialog-confirm").click();
  await expect(page.getByTestId("toast")).toHaveText("Fonte excluída.");
  await expect(page.getByTestId("income-sources-empty")).toBeVisible();
});
