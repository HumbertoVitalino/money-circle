import path from "node:path";
import { expect, type Page, test } from "@playwright/test";
import {
  COOKIE_CONSENT_COOKIE,
  COOKIE_NOTICE_VERSION,
  serializeConsent,
} from "../../src/account/domain/cookie-consent";
import { setStartingWealth } from "../support/balance";
import {
  addCardExpense,
  answerInPending,
  cardIdOf,
  createCard,
  inviteToCard,
  openInvoice,
} from "../support/cards";
import {
  addExpense,
  addSource,
  giveConsent,
  type Member,
  openSplit,
  sharedOrganizer,
  signedInMembers,
} from "../support/income-split";
import { currentMonth } from "../support/ledger";
import { resetAuthAttempts } from "../support/organizers";

// Intent 261211 (FR2.5, NFR4, NFR6): the four screenshots of the landing page, taken from the app
// running locally with a fictitious couple, "Ana Exemplo" and "Bruno Exemplo" (emails on
// @teste.local, made by the local admin API), their organizer "Casa", profile incomes, a few
// example expenses and a shared card with its invoice. Amounts are integer cents and the screens
// show them in BRL. Run with `npm run shots:landing` (playwright.screenshots.config.ts); the PNGs
// go to src/app/_landing/screens/ and are committed with the page.
const SCREENS_DIR = path.resolve("src", "app", "_landing", "screens");

/** A day of the current month, never after today (the screens show the current month). */
function dayOfMonth(day: number): string {
  const month = currentMonth();
  const today = Number(
    new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", day: "2-digit" }).format(
      new Date(),
    ),
  );
  return `${month}-${String(Math.min(day, today)).padStart(2, "0")}`;
}

async function acceptCookies(member: Member, baseURL: string) {
  await member.page.context().addCookies([
    {
      name: COOKIE_CONSENT_COOKIE,
      value: serializeConsent(COOKIE_NOTICE_VERSION, ["necessary"]),
      url: baseURL,
    },
  ]);
}

async function shoot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  // When the shots run against `next dev` (the reused local server), its indicator stays out of
  // the picture; a production server has none.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  // Nothing transient on the picture: no toast, no focus ring.
  await expect(page.getByTestId("toast")).toHaveCount(0, { timeout: 10_000 });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.screenshot({ path: path.join(SCREENS_DIR, `${name}.png`), animations: "disabled" });
}

test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("capturas da página de apresentação, com o casal fictício", async ({
  page,
  browser,
  baseURL,
}) => {
  const [ana, bruno] = (await signedInMembers(page, browser, ["Ana Exemplo", "Bruno Exemplo"])) as [
    Member,
    Member,
  ];
  for (const member of [ana, bruno]) await acceptCookies(member, baseURL!);
  const month = currentMonth();
  const casa = await sharedOrganizer([ana.account.email, bruno.account.email], "Casa");

  // Profile incomes: R$ 6.500,00 and R$ 4.500,00, used in the Divisão (about 59% and 41%).
  await giveConsent(casa, ana.account.email);
  await giveConsent(casa, bruno.account.email);
  await addSource(ana.account.email, { startMonth: month, amountCents: 650_000 });
  await addSource(bruno.account.email, { startMonth: month, amountCents: 450_000 });
  await setStartingWealth(ana.account.email, 1_250_000, month);
  await setStartingWealth(bruno.account.email, 830_000, month);

  // Split expenses of the house.
  const expenses: { amountCents: number; day: number; description: string; mercado?: true }[] = [
    { amountCents: 240_000, day: 1, description: "Aluguel" },
    { amountCents: 18_740, day: 3, description: "Conta de luz" },
    { amountCents: 11_990, day: 4, description: "Internet" },
    { amountCents: 61_235, day: 6, description: "Compras do mês", mercado: true },
    { amountCents: 8_950, day: 9, description: "Feira", mercado: true },
  ];
  for (const expense of expenses) {
    await addExpense(casa, ana.account.email, {
      amountCents: expense.amountCents,
      occurredOn: dayOfMonth(expense.day),
      ownership: "split",
      description: expense.description,
      category: expense.mercado ? "Mercado" : "Moradia",
    });
  }

  // A shared card with its invoice.
  await createCard(ana.page, "Cartão da casa", 28);
  await inviteToCard(ana.page, "Cartão da casa", "Bruno Exemplo");
  await answerInPending(bruno.page, "Ana Exemplo", "Cartão da casa", "accept");
  const cardId = await cardIdOf(ana.account.email, "Cartão da casa");
  for (const purchase of [
    { amountCents: 17_800, day: 2, description: "Restaurante" },
    { amountCents: 8_470, day: 5, description: "Farmácia" },
    { amountCents: 4_620, day: 7, description: "Padaria" },
  ]) {
    await addCardExpense(casa, ana.account.email, cardId, {
      amountCents: purchase.amountCents,
      occurredOn: dayOfMonth(purchase.day),
      description: purchase.description,
    });
  }

  // 1. Painel.
  await ana.page.goto("/painel");
  await expect(ana.page.getByTestId("person-balance")).toBeVisible();
  await shoot(ana.page, "painel");

  // 2. Registro rápido, with an example filled in.
  await ana.page.getByTestId("fab-add").click();
  // Intent 261215 (FR2.1): the sheet opens with the keyboard closed; the amount takes a tap.
  await expect(ana.page.getByRole("dialog", { name: "Novo gasto" })).toBeFocused();
  await ana.page.getByTestId("amount-input").fill("89,90");
  await ana.page.getByTestId("category-chip-Mercado").click();
  await shoot(ana.page, "registro-rapido");
  await ana.page.keyboard.press("Escape");
  await expect(ana.page.getByTestId("quick-add")).toHaveCount(0);

  // 3. Divisão of the month.
  await openSplit(ana.page);
  await expect(ana.page.getByTestId("split-member")).toHaveCount(2);
  await shoot(ana.page, "divisao");

  // 4. Fatura of the shared card.
  await openInvoice(ana.page, cardId, month);
  await expect(ana.page.getByTestId("invoice-total")).toHaveText("R$ 308,90");
  await shoot(ana.page, "fatura");

  await bruno.close();
});
