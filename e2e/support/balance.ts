import { type Browser, expect, type Locator, type Page } from "@playwright/test";
import {
  addSource,
  giveConsent,
  type Member,
  type SharedOrganizer,
  sharedOrganizer,
  signedInMembers,
} from "./income-split";
import { currentMonth } from "./ledger";
import { withAdmin } from "./organizers";

// Intent 261206, U4 end-to-end helpers: the starting wealth written straight into its table by
// the migration owner (so it can start in a past month; through the screen it always starts in
// the current one, BR1.2), two members Ana and Rafa in the shared organizer Casa with a profile
// income each, the panel's blocks and the keyboard steps.

/** The starting wealth of the person with `email`, from `startMonth` on ("YYYY-MM"). */
export async function setStartingWealth(
  email: string,
  amountCents: number,
  startMonth: string = currentMonth(),
): Promise<void> {
  await withAdmin(async (sql) => {
    const [person] = await sql<{ id: string }[]>`
      select person_id as id from app.user_profile where email = ${email}`;
    if (!person) throw new Error("the person is not activated yet");
    await sql`insert into app.starting_wealth (person_id, amount_cents, start_month)
              values (${person.id}, ${amountCents}, ${`${startMonth}-01`}::date)`;
  });
}

export interface BalanceCasa {
  ana: Member;
  rafa: Member;
  casa: SharedOrganizer;
  /** The first month of Casa, of the incomes and of the starting wealths. */
  since: string;
}

/**
 * Ana (R$ 6.000,00 a month) and Rafa (R$ 4.000,00) signed in, members of Casa since `since`, each
 * with R$ 10.000,00 of starting wealth from `since` on and, unless `rafaConsent` is false, the
 * consent of both: a Dividida expense counts 60% for Ana and 40% for Rafa.
 */
export async function balanceCasa(
  page: Page,
  browser: Browser,
  options: { since?: string; rafaConsent?: boolean } = {},
): Promise<BalanceCasa> {
  const [ana, rafa] = (await signedInMembers(page, browser, ["Ana", "Rafa"])) as [Member, Member];
  const since = options.since ?? currentMonth();
  const emails = [ana.account.email, rafa.account.email];
  const casa = await sharedOrganizer(emails, "Casa", since === currentMonth() ? undefined : since);
  await giveConsent(casa, ana.account.email);
  if (options.rafaConsent !== false) await giveConsent(casa, rafa.account.email);
  await addSource(ana.account.email, { startMonth: since, amountCents: 600_000 });
  await addSource(rafa.account.email, { startMonth: since, amountCents: 400_000 });
  for (const email of emails) await setStartingWealth(email, 1_000_000, since);
  return { ana, rafa, casa, since };
}

/** Opens the panel on `month` (the current one without `?mes`) and waits for the balance. */
export async function openPanel(page: Page, month?: string): Promise<Locator> {
  await page.goto(month ? `/painel?mes=${month}` : "/painel");
  const balance = page.getByTestId("person-balance");
  await expect(balance).toBeVisible();
  return balance;
}

/** A line of the balance block ("balance-closing", "balance-my-expenses", …). */
export function balanceLine(page: Page, testId: string): Locator {
  return page.getByTestId("person-balance").getByTestId(testId);
}

/** Presses Tab until the element (or the one with `testId`) has the focus. */
export async function tabUntil(page: Page, element: string | Locator) {
  const target = typeof element === "string" ? page.getByTestId(element) : element;
  for (
    let i = 0;
    i < 60 && !(await target.evaluate((el) => el === document.activeElement));
    i += 1
  ) {
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
}
