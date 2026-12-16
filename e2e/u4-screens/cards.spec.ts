import { expect, test } from "@playwright/test";
import { addCardExpense, cardIdOf, createCard, openInvoice, personalOf } from "../support/cards";
import { currentMonth } from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";
import { expectEmptyList, expectScreen, SMALL_PHONE } from "../support/screens";

// Intent 261214, U4 (FR6.1, FR6.2, FR7.1, NFR1, NFR2, NFR7): the cards and the invoice in the
// Aconchego identity, empty and with data. In both themes axe finds nothing, each screen has
// exactly one h1 and nothing scrolls sideways on a phone of 360 px.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

/** `--accent` in each theme. */
const APRICOT = { light: "rgb(219, 107, 49)", dark: "rgb(240, 138, 80)" } as const;

for (const scheme of ["light", "dark"] as const) {
  const theme = scheme === "light" ? "claro" : "escuro";

  test(`os cartões e a fatura passam no axe e cabem em 360 px no tema ${theme} (FR6.1, FR7.1, NFR1, NFR7)`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize(SMALL_PHONE);
    await page.emulateMedia({ colorScheme: scheme });
    const account = await confirmedAccount("Gabi");
    await signIn(page, account);

    await page.goto("/cartoes");
    const empty = await expectEmptyList(page, "Que tal cadastrar um cartão?");
    const newCard = page.getByTestId("new-card-button");
    await expect(empty.getByTestId("new-card-button")).toHaveText("Cadastrar cartão");
    await expect(newCard).toHaveCSS("background-color", APRICOT[scheme]);
    await expectScreen(page, "Cartões", "Cartões vazia");

    // The first card takes the place of the kitten; the same action goes under the list.
    await createCard(page, "Nubank da família", 28);
    await expect(page.getByTestId("empty-state")).toHaveCount(0);
    await expect(newCard).toHaveCount(1);
    await expect(newCard).toHaveCSS("background-color", APRICOT[scheme]);
    await expectScreen(page, "Cartões", "Cartões com um cartão");

    const month = currentMonth();
    const cardId = await cardIdOf(account.email, "Nubank da família");
    await openInvoice(page, cardId, month);
    await expectEmptyList(page, "As compras desta fatura aparecem aqui.");
    await expectScreen(page, "Fatura", "Fatura vazia");

    await addCardExpense(await personalOf(account.email), account.email, cardId, {
      amountCents: 123_456_789,
      occurredOn: `${month}-01`,
      description: "Geladeira, fogão e máquina de lavar da casa nova",
      ownership: "author",
    });
    await openInvoice(page, cardId, month);
    await expect(page.getByTestId("invoice-total")).toHaveText("R$ 1.234.567,89");
    await expect(page.getByTestId("invoice-pay-open")).toHaveCSS(
      "background-color",
      APRICOT[scheme],
    );
    await expectScreen(page, "Fatura", "Fatura com uma compra");

    await page.getByTestId("invoice-pay-open").click();
    await expect(page.getByTestId("invoice-payment-form")).toBeVisible();
    await expectScreen(page, "Fatura", "Fatura com o registro do pagamento aberto");
  });
}

test("a fatura volta para Cartões pelo link do topo, com alvo de 44 px (FR6.1, NFR2)", async ({
  page,
}) => {
  const account = await confirmedAccount("Gabi");
  await signIn(page, account);
  await createCard(page, "Nubank", 5);
  await openInvoice(page, await cardIdOf(account.email, "Nubank"));
  const back = page.getByTestId("back-link");
  expect((await back.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await back.click();
  await expect(page).toHaveURL(/\/cartoes$/);
  await expect(page.getByTestId("card-row-Nubank")).toBeVisible();
});
