import { expect, test } from "@playwright/test";
import { makeAcceptancesOutdated } from "../support/account-flows";
import {
  confirmedAccount,
  resetAuthAttempts,
  SIGNED_IN_LANDING,
  signIn,
} from "../support/organizers";

// Intent 261213-pre-release-admin (FR1.1, FR1.2): Cartões and Investimentos are protected like the
// other screens: an account whose accepted texts are not the ones in force lands on "Antes de
// começar", and without a session the two routes go to "Entrar".
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("com aceite pendente, /cartoes e /investimentos levam a Antes de começar (FR1.1)", async ({
  page,
}) => {
  const account = await confirmedAccount("Ana");
  await signIn(page, account, SIGNED_IN_LANDING);

  // A newer text is in force than the one Ana accepted; the proxy reads the accepted versions
  // again once the signed session_meta cookie is gone, as on the next sign-in.
  await makeAcceptancesOutdated(account.email);
  await page.context().clearCookies({ name: "session_meta" });

  for (const path of [
    "/cartoes",
    "/investimentos",
    "/cartoes/00000000-0000-4000-8000-000000000000/fatura",
  ]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/antes-de-comecar$/);
  }
  await expect(page.getByTestId("before-you-start")).toBeVisible();
});

test("sem sessão, /cartoes e /investimentos levam a Entrar (FR1.2)", async ({ page }) => {
  for (const path of ["/cartoes", "/investimentos"]) {
    await page.goto(path);
    await expect(page, path).toHaveURL(/\/entrar$/);
  }
});
