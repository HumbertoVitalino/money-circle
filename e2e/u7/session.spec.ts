import { expect, test } from "@playwright/test";
import { sessionCookieNames } from "../support/account-flows";
import { confirmedAccount, recordExpense, resetAuthAttempts, signIn } from "../support/organizers";

// US1.4 (F5, F7.3; BR21.12, BR21.13): "Sair" ends the session of this device only. Going back
// afterwards shows no data, and the person's other device stays connected and keeps working.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("Sair e voltar sem ver dados; o outro aparelho continua conectado", async ({
  page,
  browser,
}) => {
  const account = await confirmedAccount("Lia");
  await signIn(page, account);
  await recordExpense(page, "42,00");
  await expect(page.getByTestId("transaction-row")).toHaveCount(1);

  const otherContext = await browser.newContext();
  const other = await otherContext.newPage();
  await signIn(other, account);
  await expect(other.getByTestId("transaction-row")).toHaveCount(1);

  // "Sair" on this device: back to "Entrar", with the session cookies gone.
  await page.goto("/perfil");
  await page.getByTestId("sign-out").click();
  await expect(page).toHaveURL(/\/entrar$/);
  await expect.poll(() => sessionCookieNames(page)).toEqual([]);

  // Going back in the history and opening Início again show no data.
  // Next may replay the RSC request of the protected page and land on "/entrar?_rsc=<id>"; the
  // address is still "Entrar" and the check that no data shows is what matters here.
  await page.goBack();
  await expect(page).toHaveURL(/\/entrar(\?_rsc=[\w-]+)?$/);
  await expect(page.getByTestId("transaction-row")).toHaveCount(0);
  await page.goto("/inicio");
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByTestId("organizer-name")).toHaveCount(0);

  // The other device still reads and writes (BR21.13: Sair ends only this device's session).
  await other.reload();
  await expect(other).toHaveURL(/\/inicio$/);
  await expect(other.getByTestId("transaction-row")).toHaveCount(1);
  await recordExpense(other, "15,00");
  await expect(other.getByTestId("transaction-row")).toHaveCount(2);

  // Signing in again on the first device shows the data of both.
  await signIn(page, account);
  await expect(page.getByTestId("transaction-row")).toHaveCount(2);
  await otherContext.close();
});
