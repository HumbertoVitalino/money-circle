import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

// Delivery check in homologação (cicd-pipeline.md, stage 7): sign in with the fixed test
// account, check that /admin answers 404 to it, record R$ 50,00 in Alimentação and see it at the
// top of the list. U1 has no
// description field yet (U4), so the run is identified by the amount and the time only.
// Runs only with E2E_BASE_URL, from .github/workflows/deliver.yml.
const email = process.env.E2E_TEST_EMAIL ?? "";
const password = process.env.E2E_TEST_PASSWORD ?? "";

test.skip(!process.env.E2E_BASE_URL || !email || !password, "only in homologação");

test("entrar, registrar R$ 50,00 e ver no topo", async ({ page, context }) => {
  const health = await page.request.get("/api/saude");
  expect(health.status()).toBe(200);

  await page.goto("/entrar");
  await page.getByTestId("signin-email").fill(email);
  await page.getByTestId("signin-password").fill(password);
  await page.getByTestId("signin-submit").click();
  // Intent 261206 (U4): signing in lands on the panel. The semear job gave the fixed account a
  // starting wealth and an income source, so the balance block shows the month (R1). Read only.
  await expect(page).toHaveURL(/\/painel$/);
  const balance = page.getByTestId("person-balance");
  await expect(balance).toHaveAttribute("data-state", "balance");
  await expect(balance.getByTestId("balance-closing")).toBeVisible();
  // Intent 261214 (FR4.1 to FR4.3): the theme button changes the published panel and changes it
  // back. The choice lives only in the cookie of this browser, so nothing is written.
  await page.getByRole("button", { name: "Usar tema escuro" }).click();
  await expect(page.locator("html")).toHaveClass(/(^|\s)dark(\s|$)/);
  await page.getByRole("button", { name: "Usar tema claro" }).click();
  await expect(page.locator("html")).toHaveClass(/(^|\s)light(\s|$)/);
  await expect(page.getByTestId("theme-error")).toHaveCount(0);
  // Intent 261206 (U6): the seeded boxes make the block "Investimentos" and the total wealth of
  // the current month show; the block opens R13. Read only: no box nor movement is written here.
  await expect(balance.getByTestId("balance-total-wealth")).toBeVisible();
  await expect(page.getByTestId("panel-savings-count")).toBeVisible();
  await page.getByTestId("panel-savings-open").click();
  await expect(page).toHaveURL(/\/investimentos$/);
  await expect(page.getByRole("heading", { level: 1, name: "Investimentos" })).toBeVisible();
  await expect(page.getByTestId("savings-box-Reserva (referência)")).toBeVisible();

  // Intent 261206 (U7): the seed accepted the current texts (the check would stop at "Antes de
  // começar" otherwise) and keeps an active VR, so the block "VR/VA" shows its balance and opens
  // R14. Read only: no benefit nor recharge is written here.
  await page.goto("/painel");
  await expect(page.getByTestId("panel-benefit-vr")).toBeVisible();
  await expect(page.getByTestId("panel-benefit-balance-vr")).toBeVisible();
  await page.getByTestId("panel-benefits-open").click();
  await expect(page).toHaveURL(/\/vr-va$/);
  await expect(page.getByRole("heading", { level: 1, name: "VR/VA" })).toBeVisible();
  await expect(page.getByTestId("benefit-balance-vr")).toBeVisible();

  // Intent 261213 (FR3.1, deployment-pipeline Q1 C): the fixed account is not an admin, so the
  // admin panel of the published environment answers 404, also with the 90-day window. Nobody is
  // added to private.admin here.
  const adminPanel = await page.goto("/admin");
  expect(adminPanel?.status()).toBe(404);
  const adminSeries = await page.goto("/admin?dias=90");
  expect(adminSeries?.status()).toBe(404);

  // Then Lançamentos, in the Pessoal, where the R$ 50,00 are recorded as before.
  await page.goto("/inicio");
  await expect(page.getByTestId("fab-add")).toBeVisible();
  await page.getByTestId("organizer-switcher").click();
  await page.getByTestId("organizer-option-Pessoal").click();
  await expect(page.getByTestId("organizer-name")).toHaveText("Pessoal");

  await page.getByTestId("fab-add").click();
  await page.getByTestId("amount-input").fill("50,00");
  // Intent 261206 (U5, R-03): the quick record opens without a card, even with the seeded
  // "Cartão (referência)", so the R$ 50,00 never go on it. Work 261209-usability-quick-wins
  // (FR6): the card is the chip on the line of "Hoje", without "Mais opções"; a fresh browser
  // remembers no card, and "Sem cartão" is chosen anyway so the check never depends on it.
  await expect(page.getByTestId("record-card")).toBeVisible();
  await page.getByTestId("record-card").selectOption("");
  await expect(page.getByTestId("record-card")).toHaveValue("");
  // Intent 261206 (U7, F4): with the seeded VR, "Pago com" shows and starts at "Conta ou cartão".
  await expect(page.getByTestId("paid-with-account")).toBeChecked();
  await page.getByTestId("category-chip-Alimentação").click();
  await page.getByTestId("record-button").click();
  await expect(page.getByTestId("toast")).toHaveText("Gasto registrado.");
  await expect(page.getByTestId("transaction-row").first()).toContainText("Alimentação");
  await expect(page.getByTestId("day-label").first()).toHaveText("Hoje");

  // Intent 261206 (U1): Perfil > Rendimentos opens with its section. Read only: the fixed
  // account's sources are not touched (Q1 of the infrastructure design).
  await page.goto("/perfil/rendimentos");
  await expect(page.getByTestId("income-sources-title")).toHaveText("Como você recebe");
  // Intent 261206 (U2): the section "Entradas do mês" in the current month (no later month to go
  // to). Read only: R4 is not opened and nothing is written.
  const entries = page.getByTestId("month-income-section");
  await expect(entries).toBeVisible();
  await expect(entries.getByRole("heading", { name: "Entradas do mês" })).toBeVisible();
  await expect(entries.getByTestId("month-next")).toHaveAttribute("aria-disabled", "true");
  await expect(entries.getByTestId("month-income-open")).toBeEnabled();

  // The session cookie lets Lighthouse measure the panel of the same account (NFR1.1, NFR1.40).
  const cookie = (await context.cookies())
    .filter((c) => c.name.startsWith("sb-"))
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  mkdirSync("coverage/homologacao", { recursive: true });
  writeFileSync("coverage/homologacao/session-cookie.txt", cookie, { mode: 0o600 });
});
