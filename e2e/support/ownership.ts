import { type Browser, expect, type Locator, type Page } from "@playwright/test";
import {
  type Member,
  type SharedOrganizer,
  setProfileIncome,
  sharedOrganizer,
  signedInMembers,
} from "./income-split";
import { currentMonth } from "./ledger";

// Intent 261206, U3 end-to-end helpers: two accounts, Ana and Beto, in the shared organizer Casa
// with a profile income and the consent each (so the Divisão of the month is complete), and the
// steps of the list and of the edit screen of an expense.

export interface OwnershipCasa {
  ana: Member;
  beto: Member;
  casa: SharedOrganizer;
  month: string;
  /** Beto's membership in Casa: the key of "Só de Beto" in Ana's choice. */
  betoMembershipId: string;
}

/** Ana and Beto signed in, members of Casa, Casa open on both pages. */
export async function ownershipCasa(page: Page, browser: Browser): Promise<OwnershipCasa> {
  const [ana, beto] = (await signedInMembers(page, browser, ["Ana", "Beto"])) as [Member, Member];
  const casa = await sharedOrganizer([ana.account.email, beto.account.email]);
  const month = currentMonth();
  await setProfileIncome(casa, ana.account.email, month, 600_000);
  await setProfileIncome(casa, beto.account.email, month, 400_000);
  for (const member of [ana, beto]) {
    await member.page.goto("/inicio");
    await expect(member.page.getByTestId("organizer-name")).toHaveText("Casa");
  }
  return {
    ana,
    beto,
    casa,
    month,
    betoMembershipId: casa.memberships[beto.account.email]!,
  };
}

/** The row of the month list whose text has `text`. */
export function rowOf(page: Page, text: string): Locator {
  return page.getByTestId("transaction-row").filter({ hasText: text });
}

/** Opens the edit screen of the expense from the list of /inicio. */
export async function openExpense(page: Page, text: string): Promise<void> {
  await page.goto("/inicio");
  await rowOf(page, text).click();
  await expect(page.getByTestId("edit-screen")).toBeVisible();
}
