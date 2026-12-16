import { expect, type Page, test } from "@playwright/test";
import type { E2EAccount } from "../support/account";
import { openPanel, setStartingWealth } from "../support/balance";
import { cardIdOf, createCard } from "../support/cards";
import { addSource } from "../support/income-split";
import {
  cardToast,
  currentMonth,
  openMoreOptions,
  openQuickAdd,
  recordAndWait,
  secondOrganizer,
} from "../support/ledger";
import { expectNoViolations } from "../support/month-income";
import {
  confirmedAccount,
  openLancamentos,
  resetAuthAttempts,
  signIn,
} from "../support/organizers";

// Work 261209-usability-quick-wins (FR1 to FR3, FR6, NFR1): the (+) of the panel opens the quick
// record in the last organizer used and keeps the person on the panel; the fixed bottom bar leads
// to the four destinations, marks the current one and never hides the form's "Registrar"; a
// purchase on a card names its invoice with "Ver fatura"; the card chip remembers the last choice.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

/** A person whose panel shows the month (an income and a starting wealth, so no welcome). */
async function readyAccount(page: Page, name: string): Promise<E2EAccount> {
  const account = await confirmedAccount(name);
  await signIn(page, account);
  await addSource(account.email, { startMonth: currentMonth(), amountCents: 500_000 });
  await setStartingWealth(account.email, 1_000_000);
  return account;
}

/** FR2.4: the point in the middle of the bar is covered by something else (the open sheet). */
async function barIsCovered(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const nav = document.querySelector('[data-testid="bottom-nav"]');
    if (!nav) return true;
    const box = nav.getBoundingClientRect();
    const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return top !== null && !nav.contains(top);
  });
}

test("o + do painel abre no último organizador e o gasto entra no painel sem sair dele (FR3, FR2.4)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const account = await readyAccount(page, "Ana");
  const casa = await secondOrganizer(account.email, "Casa");

  // The last record of this device is in Casa.
  await openLancamentos(page);
  await openQuickAdd(page);
  await page.getByTestId("quick-add-context").click();
  await page.getByTestId("record-organizer").selectOption(casa);
  await expect(page.getByTestId("category-chip-Moradia")).toBeVisible();
  await page.getByTestId("amount-input").fill("10,00");
  await page.getByTestId("category-chip-Moradia").click();
  await recordAndWait(page);

  // FR3.1, FR3.2: on the panel, (+) opens the same form in Casa.
  await openPanel(page);
  await expect(page.getByTestId("bottom-nav-painel")).toHaveAttribute("aria-current", "page");
  await page.getByTestId("fab-add").click();
  // Intent 261215 (FR3.1, FR3.5): the organizer apart from the date, which starts today.
  await expect(page.getByTestId("quick-add-context")).toHaveText("Casa");
  await expect(page.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "true");
  // FR2.4: the open sheet covers the bar, and "Registrar" stays visible and reachable.
  expect(await barIsCovered(page)).toBe(true);
  await expect(page.getByTestId("record-button")).toBeInViewport();
  await expectNoViolations(page, "Registro rápido no painel (FR3)");

  // FR3.3: R$ 30,00 in Transporte in the Pessoal; she stays on the panel and its blocks count it.
  await page.getByTestId("quick-add-context").click();
  await page.getByTestId("record-organizer").selectOption({ label: "Pessoal" });
  await expect(page.getByTestId("category-chip-Transporte")).toBeVisible();
  await page.getByTestId("amount-input").fill("30,00");
  await page.getByTestId("category-chip-Transporte").click();
  await page.getByTestId("record-button").click();
  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");
  await expect(page).toHaveURL(/\/painel$/);
  await expect(
    page.getByTestId("panel-lines").getByTestId("month-line").filter({ hasText: "Transporte" }),
  ).toContainText("R$ 30,00");
  await expect(
    page.getByTestId("panel-organizers").getByTestId("my-share-row").filter({ hasText: "Pessoal" }),
  ).toContainText("R$ 30,00");
  await expectNoViolations(page, "Painel depois do registro (FR3.3)");
});

test("a barra leva aos destinos e marca o atual, e não aparece ao entrar (FR2)", async ({
  page,
  browser,
}) => {
  const account = await readyAccount(page, "Bia");
  await createCard(page, "Nubank", 31);
  const cardId = await cardIdOf(account.email, "Nubank");

  // From Cartões, "Painel" on the bar goes to the panel (FR2.1).
  await page.goto("/cartoes");
  const nav = page.getByRole("navigation", { name: "Navegação principal" });
  await expect(nav).toBeVisible();
  await expect(page.getByTestId("bottom-nav-cartoes")).toHaveAttribute("aria-current", "page");
  await expectNoViolations(page, "Cartões com a barra (FR2)");
  await page.getByTestId("bottom-nav-painel").click();
  await expect(page).toHaveURL(/\/painel$/);
  await expect(page.getByTestId("bottom-nav-painel")).toHaveAttribute("aria-current", "page");

  // On the invoice, "Cartões" is marked (FR2.2).
  await page.goto(`/cartoes/${cardId}/fatura`);
  await expect(page.getByTestId("bottom-nav-cartoes")).toHaveAttribute("aria-current", "page");
  await expect(page.getByTestId("bottom-nav-painel")).not.toHaveAttribute("aria-current");

  // "Lançamentos" opens the organizer in use and is marked in Resumo too.
  await page.getByTestId("bottom-nav-lancamentos").click();
  await expect(page).toHaveURL(/\/inicio$/);
  await page.goto("/resumo");
  await expect(page.getByTestId("bottom-nav-lancamentos")).toHaveAttribute("aria-current", "page");

  // FR2.3: no bar on the sign-in screen.
  const context = await browser.newContext();
  const signedOut = await context.newPage();
  await signedOut.goto("/entrar");
  await expect(signedOut.getByTestId("signin-email")).toBeVisible();
  await expect(signedOut.getByTestId("bottom-nav")).toHaveCount(0);
  await context.close();
});

test("compra parcelada no cartão diz a fatura e Ver fatura abre a parcela; o chip lembra o cartão (FR1, FR6)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const account = await confirmedAccount("Caio");
  await signIn(page, account);
  // Closing on the 31st: the first installment is in this month's invoice (BR17.2).
  await createCard(page, "Nubank", 31);
  const cardId = await cardIdOf(account.email, "Nubank");
  const month = currentMonth();

  // FR6.1: the chip, without "Mais opções", starts at "Sem cartão" on a fresh device.
  await openLancamentos(page);
  await openQuickAdd(page);
  await expect(page.getByRole("combobox", { name: "Cartão" })).toHaveValue("");
  await page.getByTestId("record-card").selectOption({ label: "Nubank" });
  await page.getByTestId("amount-input").fill("600,00");
  await openMoreOptions(page);
  await page.getByTestId("record-installments").check();
  await page.getByTestId("installment-count").selectOption("3");
  await expect(page.getByTestId("installment-preview")).toContainText("3 parcelas de R$ 200,00");
  await page.getByTestId("category-chip-Alimentação").click();
  await expectNoViolations(page, "Registro com o chip de cartão (FR6)");

  // FR1.1, FR1.2: the toast names the invoice, with "Ver fatura" next to "Desfazer".
  await recordAndWait(page, cardToast(month, 3));
  await expect(page.getByTestId("toast-undo")).toBeVisible();
  await expectNoViolations(page, "Aviso com Ver fatura (FR1)");
  await page.getByTestId("toast-invoice").click();
  await expect(page).toHaveURL(new RegExp(`/cartoes/${cardId}/fatura\\?mes=${month}$`));
  const installment = page.getByTestId("invoice-item").filter({ hasText: "parcela 1 de 3" });
  await expect(installment).toContainText("R$ 200,00");

  // FR6.2: the chip remembers Nubank; "Sem cartão" is remembered in turn.
  await openLancamentos(page);
  await openQuickAdd(page);
  await expect(page.getByTestId("record-card")).toHaveValue(cardId);
  await page.getByTestId("record-card").selectOption("");
  await page.getByTestId("amount-input").fill("10,00");
  await page.getByTestId("category-chip-Alimentação").click();
  await recordAndWait(page);
  await expect(page.getByTestId("toast-invoice")).toHaveCount(0);
  await openQuickAdd(page);
  await expect(page.getByTestId("record-card")).toHaveValue("");
});
