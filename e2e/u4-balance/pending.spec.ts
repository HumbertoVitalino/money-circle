import { expect, test } from "@playwright/test";
import { balanceCasa, balanceLine, openPanel, tabUntil } from "../support/balance";
import { addExpense } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";

// Intent 261206, U4 (US3.4; R7, F8; BR6.1 to BR6.6): the panel counts what waits for the person
// and the Pendências screen answers it from every organizer: Ana confirms one expense Rafa
// launched as hers and refuses another, after the dialog; Rafa then decides the refused one.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("confirmar, recusar e decidir um recusado (BR6.1 a BR6.4)", async ({ page, browser }) => {
  const month = currentMonth();
  const { ana, rafa, casa } = await balanceCasa(page, browser);
  for (const [description, amountCents] of [
    ["Presente", 30_000],
    ["Curso", 20_000],
  ] as const) {
    await addExpense(casa, rafa.account.email, {
      amountCents,
      occurredOn: `${month}-02`,
      ownership: { owner: ana.account.email },
      description,
    });
  }

  // The panel counts them (BR6.4) and leads to the screen.
  await openPanel(page);
  await expect(page.getByTestId("panel-pending")).toContainText("2 gastos para você confirmar");
  await expect(balanceLine(page, "balance-my-expenses")).toContainText("R$ 0,00");
  await page.getByTestId("panel-pending-open").click();
  await expect(page).toHaveURL(/\/pendencias$/);
  const toConfirm = page.getByTestId("pending-confirm-item");
  await expect(toConfirm).toHaveCount(2);
  const present = toConfirm.filter({ hasText: "Presente" });
  await expect(present).toContainText("Casa");
  await expect(present).toContainText("R$ 300,00");
  await expect(present).toContainText("lançado por Rafa em 02/");
  await expect(present).toContainText("aguardando sua confirmação");
  await expectNoViolations(page, "Pendências (R7)");

  // Confirmar, with the keyboard: the item leaves and the result is announced.
  await tabUntil(page, present.getByTestId("pending-confirm"));
  await expect(present.getByTestId("pending-confirm")).toHaveAccessibleName("Confirmar Presente");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("pending-announce")).toHaveText("Gasto confirmado.");
  await expect(toConfirm).toHaveCount(1);

  // Recusar asks first, naming who will choose.
  await toConfirm.filter({ hasText: "Curso" }).getByTestId("pending-refuse").click();
  const dialog = page.getByTestId("pending-refuse-dialog");
  await expect(dialog).toContainText("Rafa vai escolher o que fazer com ele.");
  await expectNoViolations(page, "Pendências, recusar (R7)");
  await page.getByTestId("pending-refuse-dialog-confirm").click();
  await expect(page.getByTestId("pending-empty")).toContainText("Nada esperando por você.");
  await expect(page.getByTestId("pending-back-to-panel")).toHaveAttribute("href", "/painel");

  // Rafa decides the refused expense: Dividir.
  await openPanel(rafa.page);
  await expect(rafa.page.getByTestId("panel-pending")).toContainText(
    "1 gasto recusado espera sua decisão",
  );
  await rafa.page.goto("/pendencias");
  const refused = rafa.page.getByTestId("pending-refused-item");
  await expect(refused).toHaveCount(1);
  await expect(refused).toContainText("Curso");
  await expect(refused).toContainText("recusado por Ana, lançado por você em 02/");
  await expectNoViolations(rafa.page, "Pendências, recusados (R7)");
  await refused.getByTestId("pending-split").click();
  await expect(rafa.page.getByTestId("pending-empty")).toBeVisible();

  // Ana's balance counts the confirmed expense and her 60% of the Dividida one (NFR9.1).
  await openPanel(page);
  await expect(page.getByTestId("panel-pending")).toHaveCount(0);
  await expect(balanceLine(page, "balance-my-expenses")).toContainText("R$ 420,00");
  await rafa.close();
});
