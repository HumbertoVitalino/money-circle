import { expect, type Page } from "@playwright/test";
import { currentVersions } from "../../src/account/legal/catalog";
import type { E2EAccount } from "./account";
import { withAdmin } from "./organizers";

// U7 end-to-end helpers: what the database holds for an account (its acceptances and whether it
// still exists in Auth), read by the migration owner of the local stack, and the sign-in steps
// that stop before any landing page.

export interface StoredAcceptance {
  policyVersion: string;
  termsVersion: string;
  channel: string;
}

/** The current versions of the texts, as the server computes them today. */
export function todaysVersions() {
  return currentVersions(new Date());
}

/** Every acceptance of the person with `email`, the most recent first. */
export async function acceptancesOf(email: string): Promise<StoredAcceptance[]> {
  return withAdmin(async (sql) => {
    const rows = await sql<{ policy_version: string; terms_version: string; channel: string }[]>`
      select a.policy_version, a.terms_version, a.channel
      from app.policy_acceptance a
      join app.user_profile p on p.person_id = a.person_id
      where p.email = ${email.toLowerCase()}
      order by a.accepted_at desc`;
    return rows.map((row) => ({
      policyVersion: row.policy_version,
      termsVersion: row.terms_version,
      channel: row.channel,
    }));
  });
}

/**
 * Stands for "a new version was published after the person accepted": her stored acceptances
 * are moved to a version older than today's. The catalog ships with the code, so the end-to-end
 * run cannot publish a new text; the proxy compares the same way in both cases (BR21.4).
 */
export async function makeAcceptancesOutdated(email: string): Promise<void> {
  await withAdmin(async (sql) => {
    const updated = await sql`
      update app.policy_acceptance a
      set policy_version = 'e2e-old-v0', terms_version = 'e2e-old-v0'
      from app.user_profile p
      where p.person_id = a.person_id and p.email = ${email.toLowerCase()}`;
    if (updated.count === 0) throw new Error("the person has no acceptance to make outdated");
  });
}

/** Whether Auth still has a user with `email`, and whether the profile still exists. */
export async function accountRows(email: string): Promise<{ authUsers: number; profiles: number }> {
  return withAdmin(async (sql) => {
    const [auth] = await sql<{ count: number }[]>`
      select count(*)::int as count from auth.users where email = ${email.toLowerCase()}`;
    const [profiles] = await sql<{ count: number }[]>`
      select count(*)::int as count from app.user_profile where email = ${email.toLowerCase()}`;
    return { authUsers: auth?.count ?? -1, profiles: profiles?.count ?? -1 };
  });
}

/** Submits "Entrar" and waits for the page the server chose, without accepting anything. */
export async function submitSignIn(page: Page, account: E2EAccount, landing: RegExp) {
  await page.goto("/entrar");
  await page.getByTestId("signin-email").fill(account.email);
  await page.getByTestId("signin-password").fill(account.password);
  await page.getByTestId("signin-submit").click();
  await expect(page).toHaveURL(landing);
}

/** The names of the cookies this browser context keeps for the app's session. */
export async function sessionCookieNames(page: Page): Promise<string[]> {
  return (await page.context().cookies())
    .map((cookie) => cookie.name)
    .filter((name) => name.startsWith("sb-") || name === "session_meta");
}
