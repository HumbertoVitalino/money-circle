import { expect, test } from "@playwright/test";
import { currentVersion } from "../../src/account/legal/catalog";
import { acceptancesOf, todaysVersions } from "../support/account-flows";
import { expectNoViolations } from "../support/month-income";
import { confirmedAccount, resetAuthAttempts, signIn, withAdmin } from "../support/organizers";

// Intent 261206, U7 (F8; BR3.1 to BR3.3, AC6.3.1 to AC6.3.3): an account that accepted only the
// policy 2026-12-v1 is sent to "Antes de começar", which says what the new policy covers, before
// any other page (VR/VA included); after the acceptance it goes on and is not asked again.
test.beforeEach(async () => {
  await resetAuthAttempts();
});

// Intent 261211 (FR6.2): the policy in force is now the 2026-12-v3; the screen says what the policy
// in force covers and from when, so the test reads both from the catalog.
const policyInForce = currentVersion("privacy-policy", new Date());
const [year, month, day] = policyInForce.effectiveFrom.split("-");

test("quem só aceitou a política v1 aceita a política em vigor antes de continuar", async ({
  page,
}) => {
  const current = todaysVersions();
  expect(current.policyVersion).toBe(policyInForce.version);
  expect(["2026-12-v2", "2026-12-v3"]).toContain(current.policyVersion);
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
  expect(policyInForce.whatChanged, "the policy in force says what changed").toBeTruthy();
  await expect(intro).toContainText(policyInForce.whatChanged!);
  await expect(intro).toContainText(`Em vigor desde ${day}/${month}/${year}`);
  await expectNoViolations(page, `Antes de começar com a política ${policyInForce.version} (R2)`);

  // F8.3: Continuar stays disabled until the box is ticked.
  await expect(page.getByTestId("before-continue")).toBeDisabled();
  await page.getByTestId("before-acceptance-box").check();
  await page.getByTestId("before-continue").click();
  await expect(page).toHaveURL(/\/(?:painel|boas-vindas)$/);

  // BR3.3: the versions and the date are recorded, and the screen does not come back.
  const stored = await acceptancesOf(account.email);
  expect(stored[0]).toMatchObject({
    policyVersion: policyInForce.version,
    termsVersion: current.termsVersion,
    channel: "before-you-start",
  });
  await page.goto("/vr-va");
  await expect(page).toHaveURL(/\/vr-va$/);
  await expect(page.getByRole("heading", { level: 1, name: "VR/VA" })).toBeVisible();
});
