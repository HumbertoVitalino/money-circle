import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import type { SharedOrganizer } from "./income-split";
import { withAdmin } from "./organizers";

// Intent 261206, U5 (R10 to R12): the cards screen, the share dialog, the invitations of
// Pendências and the invoice, driven through the screens; only what the screens cannot arrange
// (a purchase on another day of the card, the card id) goes through the database owner.

/** Creates a card on /cartoes and waits for its row. */
export async function createCard(page: Page, name: string, closingDay: number) {
  await page.goto("/cartoes");
  // The screen streams in: for an instant its hidden copy is in the page next to the shown one.
  await expect(page.getByTestId("new-card-button")).toHaveCount(1);
  await page.getByTestId("new-card-button").click();
  await page.getByTestId("card-name-input").fill(name);
  await page.getByTestId("card-closing-day-input").fill(String(closingDay));
  await page.getByTestId("card-save").click();
  await expect(page.getByTestId("toast")).toHaveText("Cartão cadastrado.");
  await expect(page.getByTestId(`card-row-${name}`)).toBeVisible();
}

/** The owner invites `guestName` from R11. */
export async function inviteToCard(page: Page, cardName: string, guestName: string) {
  await page.goto("/cartoes");
  await page.getByTestId(`card-share-open-${cardName}`).click();
  await expect(page.getByTestId("card-share-dialog")).toBeVisible();
  await page.getByTestId(`share-invite-${guestName}`).click();
  await expect(page.getByTestId("toast")).toHaveText("Convite enviado.");
  await expect(page.getByTestId(`card-share-${cardName}`)).toHaveText(
    `convite enviado para ${guestName}`,
  );
}

/** The guest answers the invitation in Pendências. */
export async function answerInPending(
  page: Page,
  ownerName: string,
  cardName: string,
  answer: "accept" | "refuse",
) {
  await page.goto("/pendencias");
  const invite = page.getByTestId("pending-card-invite");
  await expect(invite).toHaveText(
    new RegExp(`${ownerName} convidou você para o cartão ${cardName}`),
  );
  await invite.getByTestId(`pending-card-invite-${answer}`).click();
  await expect(invite).toHaveCount(0);
}

/** The id of the person's card `name`. */
export function cardIdOf(email: string, name: string): Promise<string> {
  return withAdmin(async (sql) => {
    const [card] = await sql<{ id: string }[]>`
      select c.id from app.card c join app.user_profile p on p.person_id = c.person_id
      where p.email = ${email} and c.name = ${name}`;
    if (!card) throw new Error(`no card ${name}`);
    return card.id;
  });
}

/**
 * A purchase without installments of the organizer on `cardId`, by `email`, on `occurredOn`: the
 * card trigger writes its invoice month. Returns its id.
 */
export async function addCardExpense(
  organizer: SharedOrganizer,
  email: string,
  cardId: string,
  input: {
    amountCents: number;
    occurredOn: string;
    description: string;
    /** "author" in a Pessoal; "split" by default. */
    ownership?: "split" | "author";
  },
): Promise<string> {
  const membershipId = organizer.memberships[email];
  if (!membershipId) throw new Error("not a member of the organizer");
  const id = randomUUID();
  await withAdmin(async (sql) => {
    const [category] = await sql<{ id: string }[]>`
      select id from app.category
      where organizer_id = ${organizer.organizerId} and name = 'Mercado' and kind = 'expense'`;
    const [person] = await sql<{ id: string }[]>`
      select person_id as id from app.user_profile where email = ${email}`;
    // As the author, under RLS, so app.transaction_card_guard decides the card columns.
    await sql.begin(async (tx) => {
      const claims = JSON.stringify({ sub: person!.id, role: "authenticated" });
      await tx`select set_config('role', 'authenticated', true),
                      set_config('request.jwt.claims', ${claims}, true)`;
      await tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                            occurred_on, description, author_membership_id,
                                            idempotency_key, ownership, card_id)
               values (${id}, ${organizer.organizerId}, 'expense', ${input.amountCents},
                       ${category!.id}, ${input.occurredOn}, ${input.description},
                       ${membershipId}, ${randomUUID()}, ${input.ownership ?? "split"},
                       ${cardId})`;
    });
  });
  return id;
}

/** The Pessoal of the person with `email`, as a one-member organizer for addCardExpense. */
export function personalOf(email: string): Promise<SharedOrganizer> {
  return withAdmin(async (sql) => {
    const [row] = await sql<{ organizer_id: string; membership_id: string }[]>`
      select o.id as organizer_id, m.id as membership_id
      from app.organizer o
      join app.membership m on m.organizer_id = o.id
      join app.user_profile p on p.person_id = m.person_id
      where p.email = ${email} and o.personal_owner_id = p.person_id`;
    if (!row) throw new Error("no Pessoal");
    const [mercado] = await sql<{ n: number }[]>`
      select count(*)::int as n from app.category
      where organizer_id = ${row.organizer_id} and name = 'Mercado' and kind = 'expense'`;
    if (!mercado || mercado.n === 0) throw new Error("the Pessoal has no Mercado");
    return { organizerId: row.organizer_id, memberships: { [email]: row.membership_id } };
  });
}

/** Opens the invoice of `month` (the current one without it) and waits for its summary. */
export async function openInvoice(page: Page, cardId: string, month?: string) {
  await page.goto(`/cartoes/${cardId}/fatura${month ? `?mes=${month}` : ""}`);
  await expect(page.getByTestId("invoice-summary")).toBeVisible();
  if (month) await expect(page.getByTestId("invoice-month")).toHaveAttribute("data-month", month);
}
