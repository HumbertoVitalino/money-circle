import { expect, test } from "@playwright/test";
import { balanceCasa, openPanel } from "../support/balance";
import { addExpense, monthName } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import { resetAuthAttempts } from "../support/organizers";
import { addTransactions } from "../support/overview";

// Intent 261206, U4 (US3.3; R6, F7; BR5.3 to BR5.5): "Gastos de [mês]" lists every expense of the
// month with what counts for the person and its mark in text, filtered by organizer and by
// category (joined by name across organizers); the footer sums what the filter shows.
//
// This month, for Ana: Rafa's Dividida "Aluguel" of R$ 1.000,00 (R$ 600,00 hers), her "Só minha"
// "Feira grande" of R$ 200,00 in Casa's Mercado, and "Feira" of R$ 50,00 in the Pessoal's Mercado.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("os filtros e o rodapé (BR5.4, BR5.5)", async ({ page, browser }) => {
  const month = currentMonth();
  const { ana, rafa, casa } = await balanceCasa(page, browser);
  await addExpense(casa, rafa.account.email, {
    amountCents: 100_000,
    occurredOn: `${month}-01`,
    ownership: "split",
    description: "Aluguel",
  });
  await addExpense(casa, ana.account.email, {
    amountCents: 20_000,
    occurredOn: `${month}-01`,
    ownership: "author",
    description: "Feira grande",
    category: "Mercado",
  });
  await addTransactions(ana.account.email, "Pessoal", [
    { amountCents: 5_000, category: "Mercado", occurredOn: `${month}-01`, description: "Feira" },
  ]);

  await openPanel(page);
  await page.getByTestId("panel-lines-all").click();
  await expect(page).toHaveURL(/\/painel\/gastos$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Gastos de ${monthName(month)}`);

  const lines = page.getByTestId("month-lines").getByTestId("month-line");
  const footer = page.getByTestId("month-lines-footer");
  await expect(lines).toHaveCount(3);
  await expect(lines.filter({ hasText: "Aluguel" })).toContainText("Dividida, minha parte");
  await expect(lines.filter({ hasText: "Aluguel" })).toContainText("Casa");
  await expect(lines.filter({ hasText: "Feira grande" })).toContainText("Só minha");
  await expect(footer).toContainText("Minha parte nas saídas");
  await expect(footer).toContainText("R$ 850,00");
  await expectNoViolations(page, "Gastos do mês (R6)");

  // By organizer.
  await page.getByTestId("filter-organizer").selectOption({ label: "Casa" });
  await expect(lines).toHaveCount(2);
  await expect(footer).toContainText("Minha parte em Casa");
  await expect(footer).toContainText("R$ 800,00");

  // And by category: Mercado of Casa only.
  await page.getByTestId("filter-category").selectOption({ label: "Mercado" });
  await expect(lines).toHaveCount(1);
  await expect(footer).toContainText("Minha parte em Casa · Mercado");
  await expect(footer).toContainText("R$ 200,00");

  // The category joins by name across organizers (BR5.3).
  await page.getByTestId("filter-organizer").selectOption({ label: "Todos" });
  await expect(lines).toHaveCount(2);
  await expect(footer).toContainText("Minha parte em Mercado");
  await expect(footer).toContainText("R$ 250,00");

  // A filter without lines says so and offers [Limpar filtros].
  await page.getByTestId("filter-organizer").selectOption({ label: "Pessoal" });
  await page.getByTestId("filter-category").selectOption({ label: "Moradia" });
  await expect(page.getByTestId("month-lines-empty")).toContainText(
    `Não achamos gastos de Pessoal · Moradia em ${monthName(month)}. Que tal ver todos?`,
  );
  await expect(footer).toContainText("R$ 0,00");
  await page.getByTestId("filter-clear").click();
  await expect(lines).toHaveCount(3);
  await expect(footer).toContainText("R$ 850,00");
  await rafa.close();
});
