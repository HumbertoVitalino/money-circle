import { expect, type Locator, type Page, test } from "@playwright/test";
import { currentMonth, openQuickAdd } from "../support/ledger";
import { expectNoViolations, openEntries, openMonthDialog } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";

// Intent 261214, U4 (FR6.5, FR9.1, NFR1, NFR2, NFR4): the sheets of the app on the common Sheet. The
// quick record rises with the normal motion and simply appears with "reduzir movimento"; it passes
// axe in both themes; and a one-off income, opened from inside the month's entries, stays on top of
// them and gives the focus back to whoever opened it.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

const animationOf = (target: Locator) =>
  target.evaluate((element) => {
    const style = getComputedStyle(element);
    return { name: style.animationName, duration: style.animationDuration };
  });

const layerOf = (target: Locator) =>
  target.evaluate((element) => Number(getComputedStyle(element).zIndex));

/** The element of the page painted in the middle of `target` is inside it: nothing covers it. */
const isOnTop = (target: Locator) =>
  target.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return element.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  });

async function openRecord(page: Page): Promise<Locator> {
  await openQuickAdd(page);
  const sheet = page.getByRole("dialog", { name: "Novo gasto" });
  await expect(sheet).toBeVisible();
  return sheet;
}

test("o registro rápido sobe com o movimento normal e fecha na sua vez (FR6.5, FR9.1)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await signIn(page, await confirmedAccount("Rita"));
  const sheet = await openRecord(page);
  expect(await animationOf(sheet)).toEqual({ name: "motion-rise-in", duration: "0.24s" });
  expect((await animationOf(page.getByTestId("quick-add-overlay"))).name).toBe("motion-fade-in");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId("fab-add")).toBeFocused();
});

test("com 'reduzir movimento', o registro rápido aparece sem animação (FR9.1, NFR4)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page, await confirmedAccount("Saulo"));
  const sheet = await openRecord(page);
  expect((await animationOf(sheet)).name).toBe("none");
  expect((await animationOf(page.getByTestId("quick-add-overlay"))).name).toBe("none");
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(page.getByTestId("fab-add")).toBeFocused();
});

for (const scheme of ["light", "dark"] as const) {
  test(`o registro rápido aberto não tem violação AA no tema ${scheme === "light" ? "claro" : "escuro"} (NFR1, NFR2)`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await signIn(page, await confirmedAccount("Tina"));
    await openRecord(page);
    await expectNoViolations(page, "registro rápido");

    // Filled in: the chosen category in apricot, "Mais opções" open and the main action enabled.
    await page.getByTestId("amount-input").fill("50,00");
    await page.getByTestId("category-chip-Alimentação").click();
    await page.getByTestId("more-options").click();
    await expect(page.getByTestId("record-description")).toBeVisible();
    await expect(page.getByTestId("record-button")).toBeEnabled();
    await expectNoViolations(page, "registro rápido preenchido");
  });
}

test("a entrada avulsa fica por cima das entradas do mês e devolve o foco a quem a abriu (FR6.5)", async ({
  page,
}) => {
  await signIn(page, await confirmedAccount("Vera"));
  await openEntries(page);
  const month = await openMonthDialog(page, currentMonth());
  const opener = month.getByTestId("month-income-add-one-off");
  await opener.click();

  const form = page.getByRole("dialog", { name: "Entrada avulsa" });
  await expect(form).toBeVisible();
  // The sheet below is still there, out of reach until the one on top closes.
  await expect(page.getByTestId("month-income-dialog")).toBeVisible();
  const overlay = page.getByTestId("one-off-dialog-overlay");
  expect(await layerOf(form)).toBeGreaterThan(await layerOf(overlay));
  expect(await layerOf(overlay)).toBeGreaterThan(
    await layerOf(page.getByTestId("month-income-dialog")),
  );
  await expect.poll(() => isOnTop(form)).toBe(true);

  // Esc closes only the one on top.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("one-off-dialog")).toHaveCount(0);
  await expect(month).toBeVisible();
  await expect(opener).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("month-income-dialog")).toHaveCount(0);
  await expect(page.getByTestId("month-income-open")).toBeFocused();
});
