import { devices, expect, type Locator, type Page, test } from "@playwright/test";
import { expectNoViolations } from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";
import { ownershipCasa, rowOf } from "../support/ownership";

// Intent 261206, U3 (NFR6.3; BR9.1): the record "Só de Beto" and Beto's answer with the keyboard
// only. "De quem é" is one Tab stop and the arrows choose inside it; axe finds no WCAG 2.1 AA
// violation in each state. Keyboard use is checked on a desktop browser, as in U1–U6.
test.use({ ...devices["Desktop Chrome"] });

test.beforeEach(async () => {
  await resetAuthAttempts();
});

async function tabTo(page: Page, target: Locator) {
  for (
    let i = 0;
    i < 80 && !(await target.evaluate((el) => el === document.activeElement));
    i += 1
  ) {
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}

test("registra Só de Beto e Beto confirma, só com o teclado (NFR6.3)", async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const { beto, betoMembershipId } = await ownershipCasa(page, browser);

  // Ana: the quick record, "Mais opções", then the arrows to "Só de Beto".
  await tabTo(page, page.getByTestId("fab-add"));
  await page.keyboard.press("Enter");
  // Intent 261215 (FR2.1, FR2.2): the sheet takes the focus; Tab reaches the amount.
  await expect(page.getByRole("dialog", { name: "Novo gasto" })).toBeFocused();
  await tabTo(page, page.getByTestId("amount-input"));
  await page.keyboard.type("7500");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("category-chip-Moradia")).toBeFocused();
  await page.keyboard.press("Space");
  await tabTo(page, page.getByTestId("more-options"));
  await page.keyboard.press("Enter");
  await tabTo(page, page.getByTestId("ownership-split"));
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("ownership-author")).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId(`ownership-member-${betoMembershipId}`)).toBeChecked();
  await expect(page.getByTestId("ownership")).toHaveAccessibleDescription(
    "Beto precisa confirmar este gasto. Até lá ele não desconta de ninguém.",
  );
  await expectNoViolations(page, "Só de Beto escolhido pelo teclado (T4)");
  await tabTo(page, page.getByTestId("record-button"));
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");
  await expect(page.getByTestId("transaction-row").first()).toContainText(
    "aguardando confirmação de Beto",
  );

  // Beto: from the list to the edit screen and Confirmar, by Tab and Enter.
  await beto.page.emulateMedia({ reducedMotion: "reduce" });
  await beto.page.reload();
  const row = rowOf(beto.page, "aguardando sua confirmação");
  await tabTo(beto.page, row);
  await beto.page.keyboard.press("Enter");
  await expect(beto.page.getByTestId("confirm-panel")).toBeVisible();
  await expectNoViolations(beto.page, "Confirmar e Recusar pelo teclado (T6)");
  await tabTo(beto.page, beto.page.getByTestId("confirm-expense"));
  await beto.page.keyboard.press("Enter");
  await expect(beto.page.getByTestId("toast")).toHaveText("Gasto confirmado.");
  await expect(beto.page.getByTestId("confirm-panel")).toBeHidden();
  await expectNoViolations(beto.page, "Gasto confirmado (T6)");
  await beto.close();
});
