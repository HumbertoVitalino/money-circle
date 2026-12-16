import { expect, test } from "@playwright/test";
import { addExpense, monthName, sharedOrganizer, signedInMembers } from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";
import { openExpense, ownershipCasa } from "../support/ownership";
import { expectEmptyList, expectScreen, SMALL_PHONE } from "../support/screens";

// Intent 261214, U4 (FR6.1, FR6.2, FR6.3, FR7.1, NFR1, NFR2, NFR7): the screens of the transactions
// in the Aconchego identity, empty and with data. In both themes axe finds nothing, each screen has
// exactly one h1 and nothing scrolls sideways on a phone of 360 px.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

/** `--accent` in each theme. */
const APRICOT = { light: "rgb(219, 107, 49)", dark: "rgb(240, 138, 80)" } as const;

for (const scheme of ["light", "dark"] as const) {
  const theme = scheme === "light" ? "claro" : "escuro";

  test(`as telas vazias trazem a gatinha e passam no axe em 360 px no tema ${theme} (FR7.1, NFR1, NFR7)`, async ({
    page,
    browser,
  }) => {
    await page.setViewportSize(SMALL_PHONE);
    await page.emulateMedia({ colorScheme: scheme });
    const [nina, beto] = await signedInMembers(page, browser, ["Nina", "Beto"]);

    const empty = await expectEmptyList(page, "Que tal registrar o primeiro gasto?");
    await expect(empty.getByTestId("empty-record")).toHaveText("Registrar gasto");
    await expectScreen(page, "Lançamentos", "Lançamentos vazio");

    await page.goto("/resumo");
    await expectEmptyList(page, "Os gastos do mês aparecem aqui, separados por categoria.");
    await expectScreen(page, "Resumo", "Resumo vazio");

    await page.goto("/pendencias");
    await expectEmptyList(page, "Nada esperando por você.");
    await expectScreen(page, "Pendências", "Pendências vazia");

    await page.goto("/painel/gastos");
    const month = monthName(currentMonth());
    await expectEmptyList(page, `Os gastos de ${month} aparecem aqui assim que forem registrados.`);
    await expectScreen(page, `Gastos de ${month}`, "Gastos do mês vazio");

    // A shared organizer without the consent: "Aceitar" is the one apricot action (FR6.2).
    await sharedOrganizer([nina!.account.email, beto!.account.email]);
    await beto!.close();
    await page.goto("/divisao");
    await expect(page.getByTestId("split-consent-accept")).toHaveCSS(
      "background-color",
      APRICOT[scheme],
    );
    await expectScreen(page, "Divisão", "Divisão sem o consentimento");
  });

  test(`as telas com lançamentos passam no axe em 360 px no tema ${theme} (FR6.1, NFR1, NFR7)`, async ({
    page,
    browser,
  }) => {
    test.slow();
    await page.setViewportSize(SMALL_PHONE);
    await page.emulateMedia({ colorScheme: scheme });
    const { ana, beto, casa, month } = await ownershipCasa(page, browser);
    await addExpense(casa, ana.account.email, {
      amountCents: 123_456_789,
      occurredOn: `${month}-01`,
      ownership: "split",
      description: "Aluguel do apartamento com condomínio e garagem",
    });
    await addExpense(casa, ana.account.email, {
      amountCents: 4_500,
      occurredOn: `${month}-01`,
      ownership: "author",
      description: "Presente",
      category: "Mercado",
    });
    await addExpense(casa, beto.account.email, {
      amountCents: 9_000,
      occurredOn: `${month}-01`,
      ownership: { owner: ana.account.email },
      description: "Conserto da bicicleta",
    });

    await page.goto("/inicio");
    await expect(page.getByTestId("transaction-row")).toHaveCount(3);
    await expect(page.getByTestId("fab-add")).toHaveCSS("background-color", APRICOT[scheme]);
    await expectScreen(page, "Lançamentos");

    await page.goto("/resumo");
    await expect(page.getByTestId("category-bar").first()).toBeVisible();
    await expectScreen(page, "Resumo");

    await page.goto("/divisao");
    await expect(page.getByTestId("split-panel")).toHaveAttribute("data-status", "complete");
    await expectScreen(page, "Divisão");

    await page.goto("/pendencias");
    await expect(page.getByTestId("pending-confirm-item")).toBeVisible();
    await expectScreen(page, "Pendências");

    await page.goto("/membros");
    await expect(page.getByTestId("invite-button")).toHaveCSS("background-color", APRICOT[scheme]);
    await expectScreen(page, "Membros");

    await page.goto("/painel/gastos");
    await expect(page.getByTestId("month-line").first()).toBeVisible();
    await expectScreen(page, `Gastos de ${monthName(month)}`);

    await openExpense(page, "Presente");
    await expectScreen(page, "Editar");
    await beto.close();
  });
}

test("Registrar gasto da lista vazia abre o registro rápido do (+) e devolve o foco (FR7.1)", async ({
  page,
}) => {
  await signIn(page, await confirmedAccount("Nina"));
  const action = page.getByTestId("empty-record");
  await expect(action).toHaveCSS("background-color", APRICOT.light);
  // One apricot action on the screen: the (+) waits in sand until there is an expense (FR6.2).
  await expect(page.getByTestId("fab-add")).not.toHaveCSS("background-color", APRICOT.light);

  await action.click();
  await expect(page.getByTestId("quick-add")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("quick-add")).toHaveCount(0);
  await expect(action).toBeFocused();

  await action.click();
  await page.getByTestId("amount-input").fill("50,00");
  await page.locator('[data-testid^="category-chip-"]').first().click();
  await page.getByTestId("record-button").click();
  await expect(page.getByTestId("toast")).toContainText("Gasto registrado.");
  await expect(page.getByTestId("transaction-row")).toHaveCount(1);
  await expect(page.getByTestId("empty-state")).toHaveCount(0);
  await expect(page.getByTestId("fab-add")).toHaveCSS("background-color", APRICOT.light);
});
