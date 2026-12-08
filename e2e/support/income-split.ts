import { randomUUID } from "node:crypto";
import { type Browser, expect, type Page } from "@playwright/test";
import type { E2EAccount } from "./account";
import { confirmedAccount, signIn, withAdmin } from "./organizers";

// Divisão end-to-end helpers: a shared organizer with several members, the profile income
// sources, the consents and the split expenses written straight into the tables by the migration
// owner (unit-test-instructions, "Dados de teste"), so a month of the Divisão is arranged in one
// step; and the steps of the consent and of Perfil > Rendimentos. Since intent 261206 (U1) the
// income comes from the person's profile and the consent is given per organizer (BR2.1, BR3.1).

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

/** "2026-12" → "dez/2026", as the list of sources writes it. */
export function shortMonth(month: string): string {
  return `${monthName(month).slice(0, 3)}/${month.slice(0, 4)}`;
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
 * the owner), its expense categories, and Casa as the last used organizer of each. `since` moves
 * its creation back to that month: the freeze only looks at the months since the creation
 * (intent 261206, NFR1.8).
 */
export async function sharedOrganizer(
  emails: readonly string[],
  name = "Casa",
  since?: string,
): Promise<SharedOrganizer> {
  return withAdmin(async (sql) => {
    const organizerId = randomUUID();
    await sql`insert into app.organizer (id, name, kind) values (${organizerId}, ${name}, 'shared')`;
    if (since) {
      await sql`update app.organizer set created_at = (${`${since}-15`}::date)::timestamptz
                where id = ${organizerId}`;
    }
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
                     (${organizerId}, 'Mercado', 'expense', true, 1)`;
    return { organizerId, memberships };
  });
}

/** BR3.1: the consent of a member in the organizer, with the visibility she chose. */
export async function giveConsent(
  organizer: SharedOrganizer,
  email: string,
  visibility: "proportion" | "amount" = "proportion",
): Promise<void> {
  const membershipId = organizer.memberships[email];
  if (!membershipId) throw new Error("not a member of the organizer");
  await withAdmin(
    (sql) => sql`insert into app.income_sharing_settings (membership_id, organizer_id, visibility)
                 values (${membershipId}, ${organizer.organizerId}, ${visibility})
                 on conflict (membership_id) do nothing`,
  );
}

/**
 * BR1.1–BR1.5, BR1.7: a profile income source of the person, with its default amount from the
 * start month on and, when given, the last month it counts in.
 */
export async function addSource(
  email: string,
  input: { startMonth: string; amountCents: number; name?: string; endMonth?: string },
): Promise<string> {
  return withAdmin(async (sql) => {
    const [person] = await sql<{ id: string }[]>`
      select person_id as id from app.user_profile where email = ${email}`;
    if (!person) throw new Error("the person is not activated yet");
    const [source] = await sql<{ id: string }[]>`
      insert into app.income_source (person_id, name, start_month, end_month)
      values (${person.id}, ${input.name ?? "Salário"}, ${`${input.startMonth}-01`},
              ${input.endMonth ? `${input.endMonth}-01` : null})
      returning id`;
    await sql`insert into app.income_source_amount (source_id, from_month, amount_cents)
              values (${source!.id}, ${`${input.startMonth}-01`}, ${input.amountCents})`;
    return source!.id;
  });
}

/** The consent in the organizer and one profile source from `startMonth` on (BR2.1). */
export async function setProfileIncome(
  organizer: SharedOrganizer,
  email: string,
  startMonth: string,
  amountCents: number,
  options: { visibility?: "proportion" | "amount"; endMonth?: string } = {},
): Promise<void> {
  await giveConsent(organizer, email, options.visibility);
  await addSource(email, { startMonth, amountCents, endMonth: options.endMonth });
}

/**
 * Intent 261206, U3: "Só de [nome]" of the person `owner` (her email), in the given situation
 * (pending when not given).
 */
export interface NamedOwnership {
  owner: string;
  status?: "pending" | "confirmed" | "refused";
}

/**
 * An expense of the organizer, written by `email`: "Dividida" (split), "Só minha" (author) or
 * "Só de [nome]" (intent 261206, U3; BR1.1). The situation of "Só de [nome]" is written through
 * the restricted path of the trigger (the mark app.ledger_confirmation_write, as the restricted
 * functions), so the expense comes as arranged. Returns the expense's id.
 */
export async function addExpense(
  organizer: SharedOrganizer,
  email: string,
  input: {
    amountCents: number;
    occurredOn: string;
    ownership: "split" | "author" | NamedOwnership;
    description?: string;
    /** Intent 261206, U4: one of the organizer's categories; Moradia when not given. */
    category?: "Moradia" | "Mercado";
  },
): Promise<string> {
  const membershipId = organizer.memberships[email];
  if (!membershipId) throw new Error("not a member of the organizer");
  const named = typeof input.ownership === "object" ? input.ownership : null;
  const ownerMembershipId = named ? (organizer.memberships[named.owner] ?? null) : null;
  if (named && !ownerMembershipId) throw new Error("the named person is not a member");
  const status = named ? (named.status ?? "pending") : null;
  const id = randomUUID();
  await withAdmin((sql) =>
    sql.begin(async (tx) => {
      await tx`select set_config('app.ledger_confirmation_write', 'on', true)`;
      const [category] = await tx<{ id: string }[]>`
        select id from app.category
        where organizer_id = ${organizer.organizerId} and name = ${input.category ?? "Moradia"}
          and kind = 'expense'`;
      await tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                            occurred_on, description, author_membership_id,
                                            idempotency_key, ownership, owner_membership_id,
                                            confirmation_status, confirmation_answered_at)
               values (${id}, ${organizer.organizerId}, 'expense', ${input.amountCents},
                       ${category!.id}, ${input.occurredOn}, ${input.description ?? null},
                       ${membershipId}, ${randomUUID()},
                       ${named ? "member" : (input.ownership as string)}, ${ownerMembershipId},
                       ${status}, ${status && status !== "pending" ? new Date() : null})`;
    }),
  );
  return id;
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

/** Accepts the consent in the open Divisão (BR3.1, F7). */
export async function acceptConsent(page: Page) {
  await page.getByTestId("split-consent-accept").click();
  await expect(page.getByTestId("toast")).toHaveText(
    "Sua renda do perfil passa a contar nesta Divisão.",
  );
  await expect(page.getByTestId("split-consent-accept")).toHaveCount(0);
}

/** Opens Perfil > Rendimentos and waits for the list of sources. */
export async function openIncomeSources(page: Page) {
  await page.goto("/perfil/rendimentos");
  await expect(page.getByTestId("income-sources-title")).toHaveText("Como você recebe");
}
