import { expect, test } from "@playwright/test";
import { acceptancesOf, todaysVersions } from "../support/account-flows";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn, withAdmin } from "../support/organizers";

// Intent 261206, U7 (F8; BR3.1 to BR3.3, AC6.3.1 to AC6.3.3): an account that accepted only the
// policy 2026-12-v1 is sent to "Antes de começar", which says what the new policy covers, before
// any other page (VR/VA included); after the acceptance it goes on and is not asked again.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

test("quem só aceitou a política v1 aceita a 2026-12-v2 antes de continuar", async ({ page }) => {
  const current = todaysVersions();
  expect(current.policyVersion).toBe("2026-12-v2");
  const account = await confirmedAccount("Ana");
  await signIn(page, account);

  // Ana's acceptance becomes the one of the first delivery: policy and terms 2026-12-v1.
  await withAdmin(async (sql) => {
    await sql`
      update app.policy_acceptance a
      set policy_version = '2026-12-v1', terms_version = '2026-12-v1'
      from app.user_profile p
      where p.person_id = a.person_id and p.email = ${account.email.toLowerCase()}`;
  });
  // The proxy keeps the accepted versions in the signed session_meta cookie; it reads them again
  // once the cookie is gone, as on the next sign-in.
  await page.context().clearCookies({ name: "session_meta" });

  for (const path of ["/painel", "/vr-va", "/inicio"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/antes-de-comecar$/);
  }
  const intro = page.getByTestId("before-intro");
  await expect(intro).toContainText(
    "A política agora trata de rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado.",
  );
  await expect(intro).toContainText("Em vigor desde 10/12/2026");
  await expectNoViolations(page, "Antes de começar com a política 2026-12-v2 (R2)");

  // F8.3: Continuar stays disabled until the box is ticked.
  await expect(page.getByTestId("before-continue")).toBeDisabled();
  await page.getByTestId("before-acceptance-box").check();
  await page.getByTestId("before-continue").click();
  await expect(page).toHaveURL(/\/(?:painel|boas-vindas)$/);

  // BR3.3: the versions and the date are recorded, and the screen does not come back.
  const stored = await acceptancesOf(account.email);
  expect(stored[0]).toMatchObject({
    policyVersion: "2026-12-v2",
    termsVersion: current.termsVersion,
    channel: "before-you-start",
  });
  await page.goto("/vr-va");
  await expect(page).toHaveURL(/\/vr-va$/);
  await expect(page.getByRole("heading", { level: 1, name: "VR/VA" })).toBeVisible();
});
