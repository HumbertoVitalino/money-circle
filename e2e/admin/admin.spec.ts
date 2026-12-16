import { expect, test } from "@playwright/test";
import { expectNoViolations } from "../support/month-income";
import {
  confirmedAccount,
  resetAuthAttempts,
  SIGNED_IN_LANDING,
  signIn,
  withAdmin,
} from "../support/organizers";

// Intent 261213-pre-release-admin (FR2.2, FR3.1, FR3.2, NFR4, NFR5): the administrator's panel at
// /admin. A common account gets "página não encontrada" (404); an account added to private.admin by
// the database owner, with the SQL of docs/operacao/admin.md, sees the four sections without any
// axe violation; no screen links to /admin.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

/** docs/operacao/admin.md, "Cadastrar": finds the person by the email and never stores it. */
async function addAdministrator(email: string): Promise<void> {
  await withAdmin(async (sql) => {
    const added = await sql`
      insert into private.admin (person_id)
      select p.person_id from app.user_profile p where p.email = lower(${email})
      on conflict (person_id) do nothing`;
    if (added.count !== 1) throw new Error("the account has no profile to add as administrator");
  });
}

/** docs/operacao/admin.md, "Tirar". */
async function removeAdministrator(email: string): Promise<void> {
  await withAdmin(
    (sql) => sql`
      delete from private.admin a
      using app.user_profile p
      where p.person_id = a.person_id and p.email = lower(${email})`,
  );
}

test("uma conta comum recebe 404 em /admin (FR3.1)", async ({ page }) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account, SIGNED_IN_LANDING);
  const response = await page.goto("/admin");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByTestId("admin-funnel")).toHaveCount(0);
  const series = await page.goto("/admin?dias=90");
  expect(series?.status()).toBe(404);
});

test("a conta administradora vê as quatro seções, sem violação do axe, e troca a série para 90 dias (FR3.3 a FR3.8, NFR4)", async ({
  page,
}) => {
  const account = await confirmedAccount("Beto");
  await signIn(page, account, SIGNED_IN_LANDING);
  await addAdministrator(account.email);

  const response = await page.goto("/admin");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("Painel administrativo · Orçabeto");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  for (const name of ["Funil", "Uso", "Saúde técnica", "Série"]) {
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  }
  await expect(page.getByTestId("admin-computed-at")).toContainText("Números calculados agora");
  await expect(page.getByTestId("admin-funnel-signups-total")).toHaveText(/^\d{1,3}(\.\d{3})*$/);
  await expect(page.getByTestId("admin-series-table").getByRole("row")).toHaveCount(31);
  await expectNoViolations(page, "/admin 30 dias");

  await page.getByTestId("admin-series-90").click();
  await expect(page).toHaveURL(/\/admin\?dias=90$/);
  await expect(page.getByTestId("admin-series-90")).toHaveAttribute("aria-current", "page");
  await expect(page.getByTestId("admin-series-table").getByRole("row")).toHaveCount(91);
  await expectNoViolations(page, "/admin 90 dias");

  // Taken out of private.admin, the panel is a page that does not exist again.
  await removeAdministrator(account.email);
  const after = await page.goto("/admin");
  expect(after?.status()).toBe(404);
});

test("nenhuma tela leva a /admin: nem o Perfil, nem a navegação (FR3.2)", async ({ page }) => {
  const account = await confirmedAccount("Caio");
  await signIn(page, account, SIGNED_IN_LANDING);
  await addAdministrator(account.email);
  // A new account's Painel sends to the welcome; Lançamentos, Perfil and VR/VA carry the bottom
  // navigation.
  for (const path of ["/inicio", "/perfil", "/vr-va"]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
  }
});
