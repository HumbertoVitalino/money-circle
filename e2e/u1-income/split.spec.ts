import AxeBuilder from "@axe-core/playwright";
import { waitForAnimations } from "../support/animations";
import { expect, type Page, test } from "@playwright/test";
import { currentMonth, openMoreOptions, openQuickAdd, recordAndWait } from "../support/ledger";
import {
  acceptConsent,
  addExpense,
  memberRow,
  monthName,
  openIncomeSources,
  openSplit,
  setProfileIncome,
  sharedOrganizer,
  signedInMembers,
} from "../support/income-split";
import { resetAuthAttempts } from "../support/organizers";

// Intent 261206, U1 (US1.2; F6–F9; BR2.1–BR2.4, BR3.1–BR3.3; AC1.2.1–AC1.2.5): the Divisão of a
// shared organizer with the income each person keeps in her profile, waiting while someone lacks
// the income or the consent, and computed once everyone is ready.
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

test("espera a renda e o consentimento de Ana, e depois divide 60/40 (AC1.2.1–AC1.2.5)", async ({
  page,
  browser,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const month = currentMonth();
  const [ana, rafa] = await signedInMembers(page, browser, ["Ana", "Rafa"]);

  // In Pessoal (one member) there is no Divisão.
  await expect(page.getByTestId("tab-transactions")).toBeVisible();
  await expect(page.getByTestId("tab-split")).toHaveCount(0);

  const casa = await sharedOrganizer([ana!.account.email, rafa!.account.email]);
  await setProfileIncome(casa, rafa!.account.email, month, 600_000);
  await addExpense(casa, rafa!.account.email, {
    amountCents: 100_000,
    occurredOn: `${month}-01`,
    ownership: "split",
  });

  // AC1.2.2: Ana has no source in force: the Divisão waits for her income, with no shares.
  await page.reload();
  await page.getByTestId("tab-split").click();
  await expect(page).toHaveURL(/\/divisao$/);
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "missing");
  await expect(page.getByTestId("split-missing")).toHaveText(
    `Falta a renda de Ana em ${monthName(month)}.`,
  );
  await expect(page.getByTestId("split-keep-recording")).toHaveText(
    "Os gastos continuam sendo registrados.",
  );
  await expect(page.getByTestId("split-member-share")).toHaveCount(0);
  await expect(page.getByTestId("income-card-amount")).toHaveText("R$ 0,00");
  await expect(page.getByTestId("split-income-link")).toHaveAttribute(
    "href",
    "/perfil/rendimentos",
  );
  // AC1.2.5: the request speaks of the income kept in the profile.
  await expect(page.getByTestId("split-consent-text")).toHaveText(
    "Para dividir os gastos da Casa pela renda, a Divisão usa a renda que você informa no seu " +
      "perfil. Você escolhe se os outros membros veem o valor ou só a proporção.",
  );
  await expectNoViolations(page, "Divisão esperando a renda (T8)");

  // AC1.2.2: a new expense of Casa is still recorded ("Só minha", so the total stays
  // R$ 1.000,00; intent 261206 U3 replaced "Individual").
  await page.goto("/inicio");
  await openQuickAdd(page);
  await page.getByTestId("amount-input").fill("50,00");
  await page.getByTestId("category-chip-Mercado").click();
  await openMoreOptions(page);
  await page.getByTestId("ownership-author").check();
  await recordAndWait(page);

  // AC1.2.3: with a source but no consent, the Divisão waits for the consent.
  await openIncomeSources(page);
  await page.getByTestId("add-income-source").click();
  await page.getByTestId("income-source-name-input").fill("Salário");
  await page.getByTestId("amount-input").fill("4000,00");
  await page.getByTestId("income-source-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Fonte adicionada.");
  await openSplit(page);
  await expect(page.getByTestId("income-card-amount")).toHaveText("R$ 4.000,00");
  await expect(page.getByTestId("split-missing")).toHaveText("Falta o consentimento de Ana.");

  // AC1.2.1: Ana accepts, and the R$ 1.000,00 is split 60/40 by the profile incomes.
  await acceptConsent(page);
  await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "complete");
  await expect(page.getByTestId("split-total")).toHaveText("Total dividido: R$ 1.000,00");
  await expect(memberRow(page, "Rafa").getByTestId("split-member-share")).toHaveText("R$ 600,00");
  await expect(memberRow(page, "Ana").getByTestId("split-member-share")).toHaveText("R$ 400,00");
  await expect(page.getByTestId("split-visibility-proportion")).toBeChecked();
  await expect(page.getByTestId("split-deduction-warning")).toBeVisible();
  await expectNoViolations(page, "Divisão calculada, com a escolha de quem vê (T8)");

  // AC1.2.4: Ana shows only the proportion: Rafa sees 40% and never her amount.
  await openSplit(rafa!.page);
  const anaRow = memberRow(rafa!.page, "Ana");
  await expect(anaRow.getByTestId("split-member-income")).toHaveText("Renda: informada");
  await expect(anaRow.getByTestId("split-member-proportion")).toHaveText("40,0%");
  await expect(rafa!.page.getByTestId("split")).not.toContainText("4.000,00");
  expect(await rafa!.page.content()).not.toContain("400000");
  await rafa!.close();
});
