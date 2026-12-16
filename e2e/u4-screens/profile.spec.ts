import { expect, type Page, test } from "@playwright/test";
import { setStartingWealth } from "../support/balance";
import { addSource } from "../support/income-split";
import {
  currentMonth,
  openMoreOptions,
  openQuickAdd,
  previousMonth,
  recordAndWait,
} from "../support/ledger";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";
import { expectEmptyList, expectScreen, SMALL_PHONE } from "../support/screens";

// Intent 261214, U4 (FR6.1, FR6.2, FR7.1, NFR1, NFR2, NFR7): the Perfil, its four screens, the
// investments and the benefits in the Aconchego identity, empty and with data. In both themes axe
// finds nothing, each screen has exactly one h1 and nothing scrolls sideways on a phone of 360 px.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

/** `--accent` in each theme. */
const APRICOT = { light: "rgb(219, 107, 49)", dark: "rgb(240, 138, 80)" } as const;

async function saveBenefit(page: Page, name?: string) {
  await page.getByTestId("benefits-new").click();
  if (name) await page.getByTestId("benefit-name").fill(name);
  await page.getByTestId("benefit-save").click();
  await expect(page.getByTestId("benefit-dialog")).toHaveCount(0);
}

for (const scheme of ["light", "dark"] as const) {
  const theme = scheme === "light" ? "claro" : "escuro";

  test(`o perfil e as suas telas, ainda vazias, passam no axe em 360 px no tema ${theme} (FR6.1, FR7.1, NFR1, NFR7)`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize(SMALL_PHONE);
    await page.emulateMedia({ colorScheme: scheme });
    await signIn(page, await confirmedAccount("Teodora de Albuquerque Vasconcelos"));

    await page.goto("/perfil");
    await expect(page.getByRole("radiogroup", { name: "Tema" })).toBeVisible();
    await expectScreen(page, "Perfil");

    await page.goto("/perfil/rendimentos");
    const sources = await expectEmptyList(page, "Que tal adicionar o que entra todo mês?");
    await expect(sources.getByTestId("add-income-source")).toHaveCSS(
      "background-color",
      APRICOT[scheme],
    );
    await expectScreen(page, "Rendimentos", "Rendimentos vazia");

    await page.goto("/perfil/categorias");
    await expect(page.getByTestId("new-category-button")).toHaveCSS(
      "background-color",
      APRICOT[scheme],
    );
    await expectScreen(page, "Categorias");

    await page.goto("/perfil/recorrentes");
    await expectEmptyList(page, "Marque “Repetir todo mês” ao registrar um gasto em Pessoal");
    await expectScreen(page, "Recorrentes", "Recorrentes vazia");

    await page.goto("/perfil/privacidade");
    await expect(page.getByTestId("privacy-accepted")).toBeVisible();
    await expectScreen(page, "Privacidade e dados");

    await page.goto("/investimentos");
    const boxes = await expectEmptyList(page, "Que tal criar uma caixinha");
    await expect(boxes.getByTestId("savings-new")).toHaveCSS("background-color", APRICOT[scheme]);
    await expectScreen(page, "Investimentos", "Investimentos vazia");

    await page.goto("/vr-va");
    const benefits = await expectEmptyList(page, "Que tal cadastrar seu VR ou VA");
    await expect(benefits.getByTestId("benefits-new")).toHaveCSS(
      "background-color",
      APRICOT[scheme],
    );
    await expectScreen(page, "VR/VA", "VR/VA vazia");
  });

  test(`rendimentos, recorrentes, investimentos e VR/VA com dados passam no axe em 360 px no tema ${theme} (FR6.1, NFR1, NFR7)`, async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize(SMALL_PHONE);
    await page.emulateMedia({ colorScheme: scheme });
    const account = await confirmedAccount("Gabi");
    await signIn(page, account);
    const month = currentMonth();
    await setStartingWealth(account.email, 123_456_789, month);
    await addSource(account.email, {
      name: "Salário do escritório de arquitetura",
      startMonth: month,
      amountCents: 123_456_789,
    });
    await addSource(account.email, {
      name: "Aulas",
      startMonth: "2025-01",
      endMonth: "2025-06",
      amountCents: 80_000,
    });

    await page.goto("/perfil/rendimentos");
    await page.getByTestId("income-sources-ended").click();
    await expect(page.getByTestId("income-source-ended-Aulas")).toBeVisible();
    await expect(page.getByTestId("wealth-edit")).toBeVisible();
    await expectScreen(page, "Rendimentos", "Rendimentos com fontes");
    await page.getByTestId("income-source-actions-Salário do escritório de arquitetura").click();
    await expect(page.getByRole("menu")).toBeVisible();
    await expectScreen(page, "Rendimentos", "Rendimentos com o menu aberto");
    await page.keyboard.press("Escape");

    await page.goto("/inicio");
    await openQuickAdd(page);
    await page.getByTestId("amount-input").fill("123456,78");
    await page.getByTestId("category-chip-Moradia").click();
    // Intent 261215 (FR3.1, FR3.3): "Outra data" on the Quando line, on view.
    await page.getByTestId("record-date").fill(`${previousMonth()}-01`);
    await openMoreOptions(page);
    await page.getByTestId("record-description").fill("Aluguel do apartamento e garagem");
    await page.getByTestId("record-recurring").check();
    await recordAndWait(page);
    await page.goto("/perfil/recorrentes");
    await expect(page.getByTestId("recurring-list")).toContainText("R$ 123.456,78");
    await expectScreen(page, "Recorrentes", "Recorrentes com um lançamento");

    await page.goto("/investimentos");
    await page.getByTestId("savings-new").click();
    await page.getByTestId("savings-box-name").fill("Reserva para a viagem de família");
    await page.getByTestId("amount-input").fill("1234567,89");
    await page.getByTestId("savings-box-save").click();
    await expect(page.getByTestId("savings-list")).toContainText("R$ 1.234.567,89");
    // The first box takes the place of the kitten; the same action goes under the list.
    await expect(page.getByTestId("empty-state")).toHaveCount(0);
    await expect(page.getByTestId("savings-new")).toHaveCSS("background-color", APRICOT[scheme]);
    await expectScreen(page, "Investimentos", "Investimentos com uma caixinha");

    await page.goto("/vr-va");
    await saveBenefit(page, "Vale-refeição da empresa");
    await expect(page.getByTestId("benefit-vr")).toBeVisible();
    await expectEmptyList(page, "Os gastos pagos com Vale-refeição da empresa em");
    await expect(page.getByTestId("benefits-new")).toHaveCSS("background-color", APRICOT[scheme]);
    await expectScreen(page, "VR/VA", "VR/VA com um benefício");
    await saveBenefit(page);
    await expect(page.getByTestId("benefit-va")).toBeVisible();
    await expect(page.getByTestId("benefits-new")).toHaveCount(0);
    await expectScreen(page, "VR/VA", "VR/VA com os dois benefícios");
  });
}

test("cada item do Perfil é uma linha de toque, com a seta no fim dela (FR6.1, NFR2)", async ({
  page,
}) => {
  await page.setViewportSize(SMALL_PHONE);
  await signIn(page, await confirmedAccount("Nina"));
  await page.goto("/perfil");
  const list = (await page.getByTestId("profile-items").boundingBox())!;
  for (const id of ["income", "cards", "categories", "recurring", "privacy"]) {
    const row = page.getByTestId(`profile-item-${id}`);
    const box = (await row.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    const arrow = (await row.locator('[data-icon="forward"]').boundingBox())!;
    expect(arrow.x).toBeGreaterThan(list.x + list.width * 0.8);
    expect(Math.abs(arrow.y + arrow.height / 2 - (box.y + box.height / 2))).toBeLessThan(2);
  }
  for (const id of ["profile-item-export", "profile-feedback"]) {
    expect((await page.getByTestId(id).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test("o Tema tem três partes de 44 px e acompanha o botão do topo na hora (FR4.4, NFR2)", async ({
  page,
}) => {
  await page.setViewportSize(SMALL_PHONE);
  await page.emulateMedia({ colorScheme: "light" });
  await signIn(page, await confirmedAccount("Nina"));
  await page.goto("/perfil");

  const parts = page.getByRole("radiogroup", { name: "Tema" }).getByRole("radio");
  await expect(parts).toHaveText(["Automático", "Claro", "Escuro"]);
  for (const part of await parts.all()) {
    expect((await part.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await expect(page.getByTestId("theme-selector-automatic")).toBeChecked();

  await page.getByRole("button", { name: "Usar tema escuro" }).click();
  await expect(page.getByTestId("theme-selector-dark")).toBeChecked();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);

  await page.getByTestId("theme-selector-light").click();
  await expect(page.locator("html")).toHaveClass(/\blight\b/);
  await expect(page.getByRole("button", { name: "Usar tema escuro" })).toBeVisible();
});

test("a primeira fonte tira a gatinha e o foco fica em Adicionar fonte (FR7.1, NFR2)", async ({
  page,
}) => {
  await signIn(page, await confirmedAccount("Nina"));
  await page.goto("/perfil/rendimentos");
  await page.getByTestId("add-income-source").click();
  await page.getByTestId("income-source-name-input").fill("Salário");
  await page.getByTestId("amount-input").fill("5000,00");
  await page.getByTestId("income-source-save").click();
  await expect(page.getByTestId("income-source-row-Salário")).toContainText("R$ 5.000,00");
  await expect(page.getByTestId("empty-state")).toHaveCount(0);
  await expect(page.getByTestId("add-income-source")).toBeFocused();
});
