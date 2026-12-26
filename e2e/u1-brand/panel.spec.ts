import { expect, type Page, test } from "@playwright/test";
import { openPanel, setStartingWealth } from "../support/balance";
import { currentMonth } from "../support/ledger";
import { expectNoViolations, monthWord } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn } from "../support/organizers";
import { addTransactions } from "../support/overview";

// Intent 261214, U1 (FR6.1 to FR6.3, NFR2, NFR7, G4): the panel in the new identity, empty and
// with data, in both themes. Its data and its states are covered by e2e/u4-balance.
const THEMES = [
  { scheme: "light", name: "claro" },
  { scheme: "dark", name: "escuro" },
] as const;

test.beforeEach(async () => {
  await resetAuthAttempts();
});

/** The blocks stream in one by one: wait for the last one before looking at the whole page. */
async function openWholePanel(page: Page) {
  await openPanel(page);
  await expect(page.locator("[aria-busy=true]")).toHaveCount(0);
}

/**
 * Every shown element painted in the apricot, as background or as drawing, outside the logo. The
 * bars of the chart are data, not a highlight: the approved palette gives `--chart-1` the same
 * apricot in the dark theme, so they are left out by their test id and by nothing else.
 */
function apricotElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const probe = document.createElement("i");
    probe.style.backgroundColor = "var(--accent)";
    document.body.append(probe);
    const apricot = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [...document.querySelectorAll("body *")]
      .filter(
        (el) => !el.closest('[data-testid="brand-lockup"], [data-testid="category-bar-fill"]'),
      )
      .filter((el) => el.getClientRects().length > 0)
      .filter((el) => {
        const style = getComputedStyle(el);
        return (
          style.backgroundColor === apricot || (el instanceof SVGElement && style.fill === apricot)
        );
      })
      .map((el) => el.getAttribute("data-testid") ?? el.outerHTML.slice(0, 120));
  });
}

async function expectPanelIdentity(page: Page, name: string) {
  // FR6.3: the (+) is the one call to action, and the kitten is only in the logo.
  expect(await apricotElements(page), name).toEqual(["fab-add"]);
  await expect(page.getByTestId("brand-mascot"), name).toHaveCount(1);
  await expect(page.getByTestId("brand-lockup").getByTestId("brand-mascot"), name).toBeVisible();
  // FR6.1: the top, the month between the arrows and the pill of the bar.
  await expect(page.getByRole("link", { name: "Perfil" }).first(), name).toBeVisible();
  await expect(page.getByTestId("month-title"), name).toContainText(
    new RegExp(monthWord(currentMonth()), "i"),
  );
  await expect(page.getByTestId("bottom-nav-painel"), name).toHaveAttribute("aria-current", "page");
  // NFR7: nothing goes past the side of a narrow phone.
  const widths = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(widths[0], name).toBeLessThanOrEqual(widths[1]!);
}

for (const { scheme, name } of THEMES) {
  test(`Painel vazio no tema ${name}: acessível e com um só destaque (FR6.1, FR6.3, NFR2)`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 360, height: 780 });
    await signIn(page, await confirmedAccount("Ana"), /\/boas-vindas$/);
    await page.getByRole("button", { name: "Fazer depois" }).click();
    await expect(page).toHaveURL(/\/painel$/);
    await openWholePanel(page);

    await expect(page.getByTestId("person-balance")).not.toHaveAttribute("data-state", "balance");
    await expect(page.getByTestId("panel-expenses")).toContainText("Nenhum gasto em");
    await expectPanelIdentity(page, `Painel vazio, ${name}`);
    await expectNoViolations(page, `Painel vazio, ${name}`);
  });

  test(`Painel com dados no tema ${name}: acessível e com um só destaque (FR6.1 a FR6.3, NFR2)`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: 360, height: 780 });
    const account = await confirmedAccount("Ana");
    // Intent 261220 (FR1.1, FR5.5): a starting wealth alone no longer skips the guided steps;
    // "Fazer depois" leaves them, as on the empty panel.
    await signIn(page, account, /\/boas-vindas$/);
    await page.getByRole("button", { name: "Fazer depois" }).click();
    await expect(page).toHaveURL(/\/painel$/);
    await setStartingWealth(account.email, 1_000_000);
    await addTransactions(account.email, "Pessoal", [
      {
        amountCents: 12_345,
        category: "Mercado",
        occurredOn: `${currentMonth()}-01`,
        description: "Feira do mês",
      },
      { amountCents: 4_000, category: "Transporte", occurredOn: `${currentMonth()}-01` },
    ]);
    await openWholePanel(page);

    // FR6.1: the Saldo final is the largest text of the highlight card.
    const closing = page.getByTestId("balance-closing").getByRole("definition");
    await expect(closing).toContainText("R$ 9.836,55");
    await expect(closing).toHaveCSS("font-size", "34px");
    // FR6.2: bars in the colours of the chart and the sentence as before.
    await expect(page.getByTestId("category-bar").first()).toContainText(
      /Mercado, R\$\s123,45, \d+%/,
    );
    await expect(page.getByTestId("panel-lines").getByTestId("month-line")).toHaveCount(2);
    await expectPanelIdentity(page, `Painel com dados, ${name}`);
    await expectNoViolations(page, `Painel com dados, ${name}`);
  });
}
