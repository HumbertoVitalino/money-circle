import { randomUUID } from "node:crypto";
import { type Browser, expect, type Page } from "@playwright/test";
import type { E2EAccount } from "./account";
import { confirmedAccount, signIn, withAdmin } from "./organizers";

// U6 end-to-end helpers: a shared organizer with several members, incomes and split expenses
// written straight into the tables by the migration owner (unit-test-instructions, "Dados de
// teste"), so a month of the Divisão is arranged in one step; and the steps of the income dialog.

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

/** "2026-12" → "dezembro", as the Divisão writes it. */
export function monthName(month: string): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? "";
}

export interface Member {
  account: E2EAccount;
  page: Page;
  close: () => Promise<void>;
}

/** Confirmed accounts signed in, each on its own browser context (the first one on `page`). */
export async function signedInMembers(
  page: Page,
  browser: Browser,
  names: readonly string[],
): Promise<Member[]> {
  const members: Member[] = [];
  for (const [index, name] of names.entries()) {
    const account = await confirmedAccount(name);
    if (index === 0) {
      await signIn(page, account);
      members.push({ account, page, close: async () => {} });
    } else {
      const context = await browser.newContext();
      const other = await context.newPage();
      await signIn(other, account);
      members.push({ account, page: other, close: () => context.close() });
    }
  }
  return members;
}

export interface SharedOrganizer {
  organizerId: string;
  /** The membership of each person, by email. */
  memberships: Record<string, string>;
}

/**
 * A shared organizer "Casa" with every person of `emails` as an active member (the first one as
 * the owner), its expense and income categories, and Casa as the last used organizer of each.
 */
export async function sharedOrganizer(
  emails: readonly string[],
  name = "Casa",
): Promise<SharedOrganizer> {
  return withAdmin(async (sql) => {
    const organizerId = randomUUID();
    await sql`insert into app.organizer (id, name, kind) values (${organizerId}, ${name}, 'shared')`;
    const memberships: Record<string, string> = {};
    for (const [index, email] of emails.entries()) {
      const [person] = await sql<{ id: string; display_name: string }[]>`
        select p.person_id as id, p.display_name from app.user_profile p where p.email = ${email}`;
      if (!person) throw new Error("the person is not activated yet");
      const [membership] = await sql<{ id: string }[]>`
        insert into app.membership (organizer_id, person_id, display_name, role, status,
                                    last_used_at)
        values (${organizerId}, ${person.id}, ${person.display_name},
                ${index === 0 ? "owner" : "member"}, 'active', now())
        returning id`;
      memberships[email] = membership!.id;
    }
    await sql`insert into app.category (organizer_id, name, kind, is_default, sort_order)
              values (${organizerId}, 'Moradia', 'expense', true, 0),
                     (${organizerId}, 'Mercado', 'expense', true, 1),
                     (${organizerId}, 'Salário', 'income', true, 0)`;
    return { organizerId, memberships };
  });
}

/** The income of a member in a month, with her consent and visibility recorded (BR20.6). */
export async function setIncome(
  organizer: SharedOrganizer,
  email: string,
  month: string,
  amountCents: number,
  visibility: "proportion" | "amount" = "proportion",
): Promise<void> {
  const membershipId = organizer.memberships[email];
  if (!membershipId) throw new Error("not a member of the organizer");
  await withAdmin(async (sql) => {
    await sql`insert into app.income_sharing_settings (membership_id, organizer_id, visibility)
              values (${membershipId}, ${organizer.organizerId}, ${visibility})
              on conflict (membership_id) do nothing`;
    await sql`insert into app.monthly_income (organizer_id, membership_id, month, amount_cents)
              values (${organizer.organizerId}, ${membershipId}, ${month}, ${amountCents})
              on conflict (membership_id, month) do update set amount_cents = excluded.amount_cents`;
  });
}

/** An expense of the organizer, written by `email`, marked split or individual (BR20.7). */
export async function addExpense(
  organizer: SharedOrganizer,
  email: string,
  input: {
    amountCents: number;
    occurredOn: string;
    splitMode: "split" | "individual";
    description?: string;
  },
): Promise<void> {
  const membershipId = organizer.memberships[email];
  if (!membershipId) throw new Error("not a member of the organizer");
  await withAdmin(async (sql) => {
    const [category] = await sql<{ id: string }[]>`
      select id from app.category
      where organizer_id = ${organizer.organizerId} and name = 'Moradia' and kind = 'expense'`;
    await sql`insert into app.transaction (organizer_id, kind, amount_cents, category_id,
                                           occurred_on, description, author_membership_id,
                                           idempotency_key, split_mode)
              values (${organizer.organizerId}, 'expense', ${input.amountCents}, ${category!.id},
                      ${input.occurredOn}, ${input.description ?? null}, ${membershipId},
                      ${randomUUID()}, ${input.splitMode})`;
  });
}

/** Opens the Divisão of `month` (the current one without `?mes`) and waits for the panel. */
export async function openSplit(page: Page, month?: string) {
  await page.goto(month ? `/divisao?mes=${month}` : "/divisao");
  await expect(page.getByTestId("split-panel")).toBeVisible();
}

/** The row of a member in the SplitPanel. */
export function memberRow(page: Page, label: string) {
  return page.getByTestId("split-member").filter({ hasText: label });
}

/** Informs the caller's income in the open Divisão, accepting the consent when it is asked. */
export async function informIncome(page: Page, amount: string) {
  await page.getByTestId("income-open").click();
  await expect(page.getByTestId("income-dialog")).toBeVisible();
  await page.getByTestId("amount-input").fill(amount);
  const consent = page.getByTestId("income-consent");
  if (await consent.isVisible()) await consent.check();
  await page.getByTestId("income-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Renda salva.");
  await expect(page.getByTestId("income-dialog")).toBeHidden();
}
