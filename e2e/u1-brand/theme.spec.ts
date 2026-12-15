import { devices, expect, type Page, test } from "@playwright/test";
import { submitSignIn } from "../support/account-flows";
import { tabUntil } from "../support/balance";
import { cardIdOf, createCard } from "../support/cards";
import { consentStorageState } from "../support/consent-state";
import {
  confirmedAccount,
  createOrganizer,
  resetAuthAttempts,
  SIGNED_IN_LANDING,
  signIn,
} from "../support/organizers";
import { addTransactions } from "../support/overview";
import { currentMonth } from "../support/ledger";

// Intent 261214, U1 (FR4.1 to FR4.6, NFR7, NFR9): the theme button at the top of every screen. The
// first paint is already in the chosen theme, because the class comes in the HTML of the server.
const LIGHT_BAR = "#fbf5ec";
const DARK_BAR = "#141414";
const PHONE_360 = { width: 360, height: 780 };

test.beforeEach(async () => {
  await resetAuthAttempts();
});

const toDark = (page: Page) => page.getByRole("button", { name: "Usar tema escuro" });
const toLight = (page: Page) => page.getByRole("button", { name: "Usar tema claro" });
const html = (page: Page) => page.locator("html");
const themeCookie = async (page: Page) =>
  (await page.context().cookies()).find((cookie) => cookie.name === "theme")?.value;

/** The class the server wrote on <html>, before any script. */
async function serverThemeOf(page: Page, path: string): Promise<string | null> {
  const response = await page.goto(path);
  const text = (await response?.text()) ?? "";
  const classes = /<html[^>]*class="([^"]*)"/.exec(text)?.[1]?.split(/\s+/) ?? [];
  return classes.find((name) => name === "dark" || name === "light") ?? null;
}

/** The colours of the browser bar that apply to this device now. */
function barColors(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')]
      .filter((meta) => !meta.media || window.matchMedia(meta.media).matches)
      .map((meta) => meta.content),
  );
}

async function expectNoSideScroll(page: Page, name: string) {
  const widths = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(widths[0], name).toBeLessThanOrEqual(widths[1]!);
}

/** One button, whole on the screen, with 44 px of touch, over nothing else of the header. */
async function expectThemeButton(page: Page, name: string) {
  const button = page.getByTestId("theme-toggle").getByRole("button");
  await expect(button, name).toHaveCount(1);
  await expect(button, name).toBeInViewport({ ratio: 1 });
  const box = (await button.boundingBox())!;
  expect(box.width, name).toBeGreaterThanOrEqual(44);
  expect(box.height, name).toBeGreaterThanOrEqual(44);
  // A tap in the middle reaches the button, so nothing covers it.
  const onTop = await button.evaluate((el) => {
    const { x, y, width, height } = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  });
  expect(onTop, name).toBe(true);
}

test("trocar o tema vale na hora, é guardado e já vem no HTML do servidor (FR4.2, FR4.3, FR4.5, NFR9)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  expect(await serverThemeOf(page, "/entrar")).toBeNull();
  expect(await barColors(page)).toEqual([LIGHT_BAR]);

  await toDark(page).click();
  await expect(html(page)).toHaveClass(/(^|\s)dark(\s|$)/);
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(20, 20, 20)");
  await expect(toLight(page)).toBeFocused();
  expect(new Set(await barColors(page))).toEqual(new Set([DARK_BAR]));
  await expect.poll(() => themeCookie(page)).toBe("dark");

  expect(await serverThemeOf(page, "/entrar")).toBe("dark");
  expect(await barColors(page)).toEqual([DARK_BAR]);
  await expect(toLight(page)).toBeVisible();
  // The same choice on another page, and back to the light one.
  expect(await serverThemeOf(page, "/")).toBe("dark");
  await toLight(page).click();
  await expect.poll(() => themeCookie(page)).toBe("light");
  expect(await serverThemeOf(page, "/criar-conta")).toBe("light");
});

test("em Automático segue o aparelho escuro e um toque fixa o claro (FR4.3)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await serverThemeOf(page, "/entrar")).toBeNull();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(20, 20, 20)");
  expect(await barColors(page)).toEqual([DARK_BAR]);
  await expect(toLight(page)).toBeVisible();
  // The device changes with the page open.
  await page.emulateMedia({ colorScheme: "light" });
  await expect(toDark(page)).toBeVisible();
  await page.emulateMedia({ colorScheme: "dark" });

  await toLight(page).click();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(251, 245, 236)");
  await expect.poll(() => themeCookie(page)).toBe("light");
  await page.reload();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(251, 245, 236)");
});

test("o botão e o seletor do Perfil mostram a mesma escolha (FR4.4)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  const account = await confirmedAccount("Ana");
  await signIn(page, account, SIGNED_IN_LANDING);
  await page.goto("/perfil");
  await expect(page.getByTestId("theme-selector-automatic")).toBeChecked();
  await toDark(page).click();
  await expect(page.getByTestId("theme-selector-dark")).toBeChecked();
  await page.getByTestId("theme-selector-automatic").click();
  await expect(toDark(page)).toBeVisible();
  await expect.poll(() => themeCookie(page)).toBe("automatic");
  await page.getByTestId("theme-selector-dark").click();
  await expect(toLight(page)).toBeVisible();

  // Through the app's own links the choice goes along.
  await page.getByTestId("bottom-nav-cartoes").click();
  await expect(page).toHaveURL(/\/cartoes$/);
  await expect(html(page)).toHaveClass(/(^|\s)dark(\s|$)/);
  await expect(toLight(page)).toBeVisible();
});

test("troca o tema só com o teclado, com o foco visível e sem perdê-lo (FR4.2, NFR7)", async ({
  browser,
  baseURL,
}) => {
  // Keyboard use is checked on a desktop browser, as in the other specs.
  const context = await browser.newContext({
    ...devices["Desktop Chrome"],
    colorScheme: "light",
    storageState: consentStorageState(baseURL!),
  });
  const page = await context.newPage();
  await page.goto("/entrar");
  await tabUntil(page, toDark(page));
  await expect(toDark(page)).toHaveCSS("outline-width", "3px");
  await page.keyboard.press("Enter");
  await expect(html(page)).toHaveClass(/(^|\s)dark(\s|$)/);
  await expect(toLight(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(html(page)).toHaveClass(/(^|\s)light(\s|$)/);
  await expect(toDark(page)).toBeFocused();
  await context.close();
});

test("sem JavaScript o botão envia a escolha e a página volta no tema novo (FR4.2, NFR9)", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    ...devices["Pixel 7"],
    colorScheme: "light",
    javaScriptEnabled: false,
    storageState: consentStorageState(baseURL!),
  });
  const page = await context.newPage();
  await page.goto("/entrar");
  // Only the CSS chooses here: the button of the other theme of the device is not shown.
  await expect(toDark(page)).toBeVisible();
  await expect(toLight(page)).toHaveCount(0);
  await toDark(page).click();
  await expect(html(page)).toHaveClass(/(^|\s)dark(\s|$)/);
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(toLight(page)).toBeVisible();
  await toLight(page).click();
  await expect(html(page)).toHaveClass(/(^|\s)light(\s|$)/);
  expect((await context.cookies()).find((cookie) => cookie.name === "theme")?.value).toBe("light");
  await context.close();
});

test("o botão está nas telas públicas, inteiro e sem rolagem horizontal a 360 px (FR4.1, NFR7)", async ({
  page,
}) => {
  await page.setViewportSize(PHONE_360);
  for (const path of [
    "/",
    "/entrar",
    "/criar-conta",
    "/recuperar-senha",
    "/auth/recuperar?token_hash=invalido",
    "/convite",
    "/politica-de-privacidade",
    "/termos-de-uso",
  ]) {
    await page.goto(path);
    await expectThemeButton(page, path);
    await expectNoSideScroll(page, path);
  }
  // Decision 5: on the phone the header of the landing page is only the signature and the button.
  await page.goto("/");
  await expect(page.getByTestId("landing-header-signin")).toBeHidden();
  await expect(page.getByTestId("landing-signin")).toBeVisible();
});

test("o botão está em todas as telas do app, inteiro e sem rolagem horizontal a 360 px (FR4.1, NFR7)", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize(PHONE_360);
  const account = await confirmedAccount("Ana");
  await submitSignIn(page, account, /\/antes-de-comecar$/);
  await expect(page.getByTestId("before-you-start")).toBeVisible();
  await expectThemeButton(page, "/antes-de-comecar");
  await expectNoSideScroll(page, "/antes-de-comecar");
  await page.getByTestId("before-acceptance-box").check();
  await page.getByTestId("before-continue").click();
  await expect(page).toHaveURL(/\/boas-vindas$/);

  await createCard(page, "Azul", 10);
  const cardId = await cardIdOf(account.email, "Azul");
  await addTransactions(account.email, "Pessoal", [
    { amountCents: 123_456_789, category: "Mercado", occurredOn: `${currentMonth()}-01` },
  ]);
  await page.goto("/inicio");
  const edit = await page.locator('a[href^="/lancamentos/"]').first().getAttribute("href");

  const expectScreen = async (path: string) => {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    expect(new URL(page.url()).pathname, path).toBe(path.split("?")[0]);
    await page.waitForLoadState("networkidle");
    await expectThemeButton(page, path);
    await expectNoSideScroll(page, path);
  };
  for (const path of [
    "/boas-vindas",
    "/painel?mes=" + currentMonth(),
    "/painel/gastos",
    "/inicio",
    "/resumo",
    "/pendencias",
    "/cartoes",
    `/cartoes/${cardId}/fatura`,
    "/investimentos",
    "/vr-va",
    "/perfil",
    "/perfil/rendimentos",
    "/perfil/categorias",
    "/perfil/recorrentes",
    "/perfil/privacidade",
    edit!,
  ]) {
    await expectScreen(path);
  }
  // The Divisão and the Membros exist only in a shared organizer.
  await page.goto("/inicio");
  await createOrganizer(page, "Casa");
  for (const path of ["/divisao", "/membros"]) await expectScreen(path);
});
