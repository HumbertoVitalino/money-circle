import { expect, test } from "@playwright/test";
import { expectNoViolations } from "../support/month-income";
import {
  confirmedAccount,
  resetAuthAttempts,
  SIGNED_IN_LANDING,
  signIn,
} from "../support/organizers";

// Intent 261214, U3 (FR8.1, FR4.3, FR13.1, NFR2): the page of an address that does not exist. It
// answers 404, says the same for every address, takes a visitor to the start and a person with a
// session back to the Painel, has the theme button, and axe finds nothing in either theme.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

const MISSING = "/nao-existe-u3";

test("um endereço que não existe responde 404 com a página nova, e sem sessão leva ao início (FR8.1)", async ({
  page,
}) => {
  const response = await page.goto(MISSING);
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle("Página não encontrada · Orçabeto");
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Essa página não existe." }),
  ).toBeVisible();
  await expect(
    page.getByText("Talvez ela tenha mudado de lugar. Vamos voltar para um caminho conhecido."),
  ).toBeVisible();
  await expect(page.getByTestId("not-found").getByTestId("brand-mascot")).toHaveAttribute(
    "data-pose",
    "curious",
  );
  await expect(page.getByRole("link", { name: "Voltar para o Painel" })).toHaveCount(0);

  // The same page for a deeper address: it never says whether a route exists.
  const deeper = await page.goto("/qualquer/coisa/aqui");
  expect(deeper?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { level: 1, name: "Essa página não existe." }),
  ).toBeVisible();

  await page.getByRole("link", { name: "Ir para o início" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId("not-found")).toHaveCount(0);
});

test("com sessão, a página leva de volta ao Painel (FR8.1)", async ({ page }) => {
  const account = await confirmedAccount("Rita");
  await signIn(page, account, SIGNED_IN_LANDING);
  const response = await page.goto(MISSING);
  expect(response?.status()).toBe(404);
  const back = page.getByRole("link", { name: "Voltar para o Painel" });
  await expect(back).toHaveAttribute("href", "/painel");
  await expect(page.getByRole("link", { name: "Ir para o início" })).toHaveCount(0);
  await back.click();
  // A new account's Painel sends to the welcome (BR2.1).
  await expect(page).toHaveURL(SIGNED_IN_LANDING);
});

test("o botão de tema no canto superior direito troca o tema (FR4.3)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(MISSING);
  const toggle = page.getByTestId("theme-toggle");
  const box = await toggle.boundingBox();
  const width = page.viewportSize()!.width;
  expect(box!.x + box!.width).toBeGreaterThan(width - 40);
  expect(box!.y).toBeLessThan(80);
  await page.getByRole("button", { name: "Usar tema escuro" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);
  await expect(page.getByRole("button", { name: "Usar tema claro" })).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(20, 20, 20)");
});

test("o axe não encontra violação na página não encontrada, nos temas claro e escuro (NFR2)", async ({
  page,
}) => {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    const response = await page.goto(MISSING);
    expect(response?.status()).toBe(404);
    await expect(page.getByTestId("not-found")).toBeVisible();
    await expectNoViolations(page, `não encontrado, tema ${colorScheme}`);
  }
});
