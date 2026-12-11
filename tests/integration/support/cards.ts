import { randomUUID } from "node:crypto";
import { asPerson, type Sql, type TxSql } from "./db";
import { arrangeSplitCasa, type SplitCasa, type SplitMember } from "./income-split";
import { arrangeCard } from "./ledger";

// Intent 261206, U5 arrangements against the local Supabase: a shared "Casa" with the card owner,
// the guest and a third member; the share through its restricted functions; purchases on the card
// written by a member under RLS (so app.transaction_card_guard decides the card columns); and the
// restricted reads called with each person's identity. Rows only the database writes are read by
// the migration owner (`admin`).

export interface CardWorld {
  casa: SplitCasa;
  /** The card owner, owner of the Casa. */
  rafa: SplitMember;
  /** The guest. */
  ana: SplitMember;
  /** A third member of the Casa, without the card. */
  caio: SplitMember;
  cardId: string;
}

/** Rafa (owner of the card and of the Casa), Ana and Caio; the card closes on `closingDay`. */
export async function arrangeCardWorld(
  appServer: Sql,
  admin: Sql,
  input: { closingDay?: number; cardName?: string } = {},
): Promise<CardWorld> {
  const casa = await arrangeSplitCasa(appServer, admin, ["Rafa", "Ana", "Caio"]);
  const [rafa, ana, caio] = casa.members as [SplitMember, SplitMember, SplitMember];
  const cardId = await arrangeCard(appServer, rafa.person, {
    name: input.cardName ?? "Nubank",
    closingDay: input.closingDay ?? 25,
  });
  return { casa, rafa, ana, caio, cardId };
}

/** app.invite_to_card as `ownerId`; answers the share id. */
export function inviteAs(
  appServer: Sql,
  ownerId: string,
  cardId: string,
  guestId: string,
): Promise<string> {
  return asPerson(appServer, ownerId, async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      select app.invite_to_card(${cardId}::uuid, ${guestId}::uuid) as id`;
    return row!.id;
  });
}

/** app.answer_card_invite as `guestId`. */
export function answerInviteAs(
  appServer: Sql,
  guestId: string,
  cardId: string,
  accept: boolean,
): Promise<unknown> {
  return asPerson(
    appServer,
    guestId,
    (tx) => tx`select app.answer_card_invite(${cardId}::uuid, ${accept})`,
  );
}

/** app.cancel_card_invite as `personId`. */
export function cancelInviteAs(appServer: Sql, personId: string, cardId: string): Promise<unknown> {
  return asPerson(appServer, personId, (tx) => tx`select app.cancel_card_invite(${cardId}::uuid)`);
}

/** app.end_card_share as `personId`. */
export function endShareAs(appServer: Sql, personId: string, cardId: string): Promise<unknown> {
  return asPerson(appServer, personId, (tx) => tx`select app.end_card_share(${cardId}::uuid)`);
}

/** The invitation and its acceptance: an active share of `cardId` with `guest`. */
export async function shareCard(
  appServer: Sql,
  owner: SplitMember,
  cardId: string,
  guest: SplitMember,
): Promise<string> {
  const id = await inviteAs(appServer, owner.person.id, cardId, guest.person.id);
  await answerInviteAs(appServer, guest.person.id, cardId, true);
  return id;
}

export interface CardExpenseInput {
  cardId: string | null;
  occurredOn: string;
  amountCents?: number;
  ownership?: "split" | "author" | "member";
  owner?: SplitMember | null;
  description?: string | null;
}

/** The INSERT of an expense with a card, inside an open transaction of the author. */
export async function insertCardExpense(
  tx: TxSql,
  organizer: { organizerId: string; categoryId: string },
  authorMembershipId: string,
  input: CardExpenseInput,
): Promise<string> {
  const id = randomUUID();
  await tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                        occurred_on, description, author_membership_id,
                                        idempotency_key, ownership, owner_membership_id, card_id)
           values (${id}, ${organizer.organizerId}, 'expense', ${input.amountCents ?? 10_000},
                   ${organizer.categoryId}, ${input.occurredOn}, ${input.description ?? null},
                   ${authorMembershipId}, ${randomUUID()}, ${input.ownership ?? "split"},
                   ${input.owner?.membershipId ?? null}, ${input.cardId})`;
  return id;
}

/** An expense of the Casa by `author`, under RLS, on a card. */
export function casaCardExpenseAs(
  appServer: Sql,
  casa: SplitCasa,
  author: SplitMember,
  input: CardExpenseInput,
): Promise<string> {
  return asPerson(appServer, author.person.id, (tx) =>
    insertCardExpense(tx, casa, author.membershipId, input),
  );
}

/** An expense of the person's own Pessoal, under RLS, on a card. */
export function personalCardExpenseAs(
  appServer: Sql,
  member: SplitMember,
  input: CardExpenseInput,
): Promise<string> {
  const space = member.person.space;
  return asPerson(appServer, member.person.id, (tx) =>
    insertCardExpense(
      tx,
      { organizerId: space.organizerId, categoryId: space.expenseCategoryId },
      space.membershipId,
      { ...input, ownership: input.ownership ?? "author" },
    ),
  );
}

export interface CardColumns {
  card_id: string | null;
  closing_day_used: number | null;
  invoice_month: string | null;
  counting_month: string;
}

/** The card columns of an expense, read by the migration owner. */
export async function cardColumnsOf(admin: Sql, transactionId: string): Promise<CardColumns> {
  const [row] = await admin<CardColumns[]>`
    select card_id, closing_day_used, invoice_month,
           to_char(counting_month, 'YYYY-MM-DD') as counting_month
    from app.transaction where id = ${transactionId}`;
  if (!row) throw new Error(`no transaction ${transactionId}`);
  return row;
}

/** app.card_invoice as `personId`, parsed. */
export function invoiceAs(
  appServer: Sql,
  personId: string,
  cardId: string,
  month: string,
): Promise<Record<string, unknown> & InvoiceJson> {
  return asPerson(appServer, personId, async (tx) => {
    const [row] = await tx<{ invoice: Record<string, unknown> & InvoiceJson }[]>`
      select app.card_invoice(${cardId}::uuid, ${month}) as invoice`;
    return row!.invoice;
  });
}

export interface InvoiceJson {
  totalCents: number;
  visibleItems: Record<string, unknown>[];
  notVisibleSumCents: number;
  guestShareCents: number;
  guestSharePartial: boolean;
  waitingOrganizers: { organizerId: string; name: string }[];
  paidCents: number;
  transferredCents: number;
  status: string;
  payments: { paymentId: string; paidOn: string; amountCents: number; mine: boolean }[];
  transfers: {
    transferId: string;
    transferredOn: string;
    amountCents: number;
    recordedByLabel: string | null;
    mine: boolean;
    current: boolean;
  }[];
}

export interface RecordOutcome {
  id: string;
  replayed: boolean;
  over_cents: number;
}

/** app.record_invoice_payment as `personId`. */
export function payAs(
  appServer: Sql,
  personId: string,
  cardId: string,
  month: string,
  input: { amountCents: number; paidOn: string; key?: string },
): Promise<RecordOutcome> {
  return asPerson(appServer, personId, async (tx) => {
    const [row] = await tx<{ id: string; replayed: boolean; over_cents: string }[]>`
      select payment_id as id, replayed, over_cents::text as over_cents
      from app.record_invoice_payment(${cardId}::uuid, ${month}, ${input.amountCents}::bigint,
                                      ${input.paidOn}::date, ${input.key ?? randomUUID()}::uuid)`;
    return { ...row!, over_cents: Number(row!.over_cents) };
  });
}

/** app.record_invoice_transfer as `personId`. */
export function transferAs(
  appServer: Sql,
  personId: string,
  cardId: string,
  month: string,
  input: { amountCents: number; transferredOn: string; key?: string },
): Promise<RecordOutcome> {
  return asPerson(appServer, personId, async (tx) => {
    const [row] = await tx<{ id: string; replayed: boolean; over_cents: string }[]>`
      select transfer_id as id, replayed, over_cents::text as over_cents
      from app.record_invoice_transfer(${cardId}::uuid, ${month}, ${input.amountCents}::bigint,
                                       ${input.transferredOn}::date,
                                       ${input.key ?? randomUUID()}::uuid)`;
    return { ...row!, over_cents: Number(row!.over_cents) };
  });
}

export interface MyCardRow {
  card_id: string;
  name: string;
  closing_day: number;
  archived: boolean;
  role: string;
  share_status: string | null;
  partner_label: string | null;
  invoice_month: string;
  invoice_total_cents: number;
  invoice_status: string;
}

/** app.my_cards as `personId`. */
export function myCardsAs(appServer: Sql, personId: string): Promise<MyCardRow[]> {
  return asPerson(appServer, personId, async (tx) => {
    const rows = await tx<(Omit<MyCardRow, "invoice_total_cents"> & { total: string })[]>`
      select card_id, name, closing_day, archived, role, share_status, partner_label,
             invoice_month, invoice_total_cents::text as total, invoice_status
      from app.my_cards()`;
    return rows.map(({ total, ...r }) => ({ ...r, invoice_total_cents: Number(total) }));
  });
}

/** app.my_card_invites as `personId`. */
export function myInvitesAs(
  appServer: Sql,
  personId: string,
): Promise<{ card_id: string; card_name: string; owner_label: string }[]> {
  return asPerson(
    appServer,
    personId,
    (tx) => tx<{ card_id: string; card_name: string; owner_label: string }[]>`
      select * from app.my_card_invites()`,
  );
}

/** The share rows of a card, read by the migration owner, oldest first. */
export async function sharesOf(admin: Sql, cardId: string) {
  return admin<
    {
      id: string;
      status: string;
      end_reason: string | null;
      guest_person_id: string | null;
      owner_person_id: string;
      answered_at: Date | null;
      ended_at: Date | null;
    }[]
  >`select id, status, end_reason, guest_person_id, owner_person_id, answered_at, ended_at
    from app.card_share where card_id = ${cardId} order by invited_at, id`;
}

/** "YYYY-MM-DD" of today in São Paulo, from the database clock. */
export async function todaySp(admin: Sql): Promise<string> {
  const [row] = await admin<{ d: string }[]>`
    select to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM-DD') as d`;
  return row!.d;
}

/** An installment purchase on `cardId` by `author` in the Casa, under RLS, with installments. */
export async function casaPurchaseAs(
  appServer: Sql,
  casa: SplitCasa,
  author: SplitMember,
  input: {
    cardId: string;
    purchasedOn: string;
    count?: number;
    totalAmountCents?: number;
    ownership?: "split" | "author" | "member";
  },
): Promise<string> {
  const id = randomUUID();
  await asPerson(appServer, author.person.id, async (tx) => {
    await tx`insert into app.installment_purchase (id, organizer_id, total_amount_cents,
                                                   installment_count, card_id, purchased_on,
                                                   first_installment_month, category_id,
                                                   author_membership_id, closing_day_used,
                                                   idempotency_key, ownership)
             values (${id}, ${casa.organizerId}, ${input.totalAmountCents ?? 30_000},
                     ${input.count ?? 3}, ${input.cardId}, ${input.purchasedOn},
                     ${input.purchasedOn.slice(0, 7)}, ${casa.categoryId}, ${author.membershipId},
                     1, ${randomUUID()}, ${input.ownership ?? "split"})`;
    await tx`select app.write_installments(${id}::uuid)`;
  });
  return id;
}
