import { expect, type Page, test } from "@playwright/test";
import { COOKIE_CONSENT_COOKIE } from "../../src/account/domain/cookie-consent";
import {
  confirmedAccount,
  resetAuthAttempts,
  SIGNED_IN_LANDING,
  signIn,
} from "../support/organizers";

// Intent 261211 (FR5, FR6.3): the cookie notice, from a clean browser (no consent cookie).
test.use({ storageState: { cookies: [], origins: [] } });

test.beforeEach(async () => {
  await resetAuthAttempts();
});

function notice(page: Page) {
  return page.getByRole("region", { name: "Aviso de cookies" });
}

async function consentCookie(page: Page) {
  return (await page.context().cookies()).find((cookie) => cookie.name === COOKIE_CONSENT_COOKIE);
}

test("a faixa aparece em /, em /entrar e no app, some com Aceitar e não volta ao recarregar (FR5.1, FR5.3)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(notice(page)).toBeVisible();
  await expect(notice(page)).toContainText("O Orçabeto usa só cookies necessários");
  await page.goto("/entrar");
  await expect(notice(page)).toBeVisible();

  const account = await confirmedAccount("Ana");
  await signIn(page, account, SIGNED_IN_LANDING);
  // Lançamentos, a screen of the app with the bottom navigation bar and the (+).
  await page.goto("/inicio");
  await expect(page.getByTestId("organizer-name")).toBeVisible();
  await expect(notice(page)).toBeVisible();
  // FR5.5: above the bottom navigation bar, without covering the (+).
  const band = (await notice(page).boundingBox())!;
  const nav = (await page.getByTestId("bottom-nav").boundingBox())!;
  const fab = (await page.getByTestId("fab-add").boundingBox())!;
  expect(band.y + band.height).toBeLessThanOrEqual(nav.y + 1);
  expect(fab.y + fab.height).toBeLessThanOrEqual(band.y + 1);

  await page.getByTestId("cookie-accept").click();
  await expect(notice(page)).toHaveCount(0);
  expect((await consentCookie(page))?.value).toBe("2026-12-v1:necessary");
  await page.reload();
  await expect(page.getByTestId("organizer-name")).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
  await page.goto("/");
  await expect(page).toHaveURL(SIGNED_IN_LANDING);
  await expect(notice(page)).toHaveCount(0);
});

test("com a escolha de uma versão antiga do aviso, a faixa volta (FR5.3)", async ({
  page,
  baseURL,
}) => {
  await page
    .context()
    .addCookies([{ name: COOKIE_CONSENT_COOKIE, value: "2026-11-v0:necessary", url: baseURL! }]);
  await page.goto("/");
  await expect(notice(page)).toBeVisible();
  await page
    .context()
    .addCookies([{ name: COOKIE_CONSENT_COOKIE, value: "2026-12-v1:necessary", url: baseURL! }]);
  await page.reload();
  await expect(page.getByTestId("landing-page")).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
});

test("o link da faixa abre a política em vigor na seção Cookies, e a faixa não cobre o texto (FR6.3, FR5.5)", async ({
  page,
}) => {
  await page.goto("/");
  await notice(page).getByTestId("cookie-notice-more").click();
  await expect(page).toHaveURL(/\/politica-de-privacidade#cookies$/);
  const heading = page.getByRole("heading", { level: 2, name: "Cookies" });
  await expect(heading).toHaveAttribute("id", "cookies");
  await expect(heading).toBeInViewport();
  await expect(page.getByTestId("legal-page-privacy-policy")).toContainText("cookie_consent");

  // The end of the text can be scrolled above the band.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const last = (await page.getByTestId("legal-text").locator("> *").last().boundingBox())!;
  const band = (await notice(page).boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual(band.y + 1);
});

test("no celular, o fim da página de apresentação rola acima da faixa, sem ficar coberto (FR1.3, FR5.5)", async ({
  page,
}) => {
  await page.goto("/");
  await expect(notice(page)).toBeVisible();
  // The last sign-up and the footer links can be scrolled above the band and used.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const band = (await notice(page).boundingBox())!;
  const terms = (await page.getByTestId("landing-footer-terms").boundingBox())!;
  expect(terms.y + terms.height).toBeLessThanOrEqual(band.y + 1);
  await page.getByTestId("landing-signup-bottom").scrollIntoViewIfNeeded();
  const signup = (await page.getByTestId("landing-signup-bottom").boundingBox())!;
  expect(signup.y + signup.height).toBeLessThanOrEqual(band.y + 1);
  await page.getByTestId("landing-signup-bottom").click();
  await expect(page).toHaveURL(/\/criar-conta$/);
});
