import { randomUUID } from "node:crypto";
import { asPerson, type Sql, type TestPerson, type TxSql } from "./db";

// U4 arrangements against the local Supabase: cards, recurring series and installment purchases.
// Rows a person writes herself are written with her identity (under RLS); series stopped in the
// past and bulk volumes are arranged by the migration owner (`admin`), as the test instructions
// say ("pelo dono das migrações").

/** The current month of São Paulo, read from the database clock. */
export async function currentMonth(admin: Sql): Promise<string> {
  const [row] = await admin<{ month: string }[]>`
    select to_char((now() at time zone 'America/Sao_Paulo')::date, 'YYYY-MM') as month`;
  return row!.month;
}

/** "YYYY-MM" shifted by `count` months (negative goes back). */
export function shiftMonth(month: string, count: number): string {
  const [year, monthNumber] = month.split("-").map(Number) as [number, number];
  const index = year * 12 + (monthNumber - 1) + count;
  const nextYear = Math.floor(index / 12);
  return `${String(nextYear).padStart(4, "0")}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** Months from `from` to `to`, both included. */
export function monthsBetween(from: string, to: string): string[] {
  const months: string[] = [];
  for (let month = from; month <= to; month = shiftMonth(month, 1)) months.push(month);
  return months;
}

/** A card of `person`, written with her identity. */
export async function arrangeCard(
  appServer: Sql,
  person: TestPerson,
  input: { name?: string; closingDay?: number; archived?: boolean } = {},
): Promise<string> {
  const id = randomUUID();
  await asPerson(
    appServer,
    person.id,
    (tx) => tx`insert into app.card (id, person_id, name, closing_day, archived_at)
               values (${id}, ${person.id}, ${input.name ?? "Nubank"}, ${input.closingDay ?? 5},
                       ${input.archived ? new Date() : null})`,
  );
  return id;
}

export interface SeriesInput {
  organizerId: string;
  authorMembershipId: string;
  categoryId: string;
  /** Intent 261206 (BR4.1): only "expense" is stored; another kind is refused by the check. */
  kind?: "expense" | "income";
  amountCents?: number;
  dayOfMonth?: number;
  startMonth: string;
  lastMaterializedMonth?: string;
  endMonth?: string | null;
  description?: string | null;
}

/** A recurring series written by the migration owner (it may start long ago). */
export async function arrangeSeries(admin: Sql, input: SeriesInput): Promise<string> {
  const id = randomUUID();
  await admin`insert into app.recurring_series (id, organizer_id, kind, amount_cents, category_id,
                                                description, day_of_month, start_month, end_month,
                                                last_materialized_month, author_membership_id)
              values (${id}, ${input.organizerId}, ${input.kind ?? "expense"},
                      ${input.amountCents ?? 200_000}, ${input.categoryId},
                      ${input.description ?? null}, ${input.dayOfMonth ?? 10}, ${input.startMonth},
                      ${input.endMonth ?? null},
                      ${input.lastMaterializedMonth ?? input.startMonth},
                      ${input.authorMembershipId})`;
  return id;
}

export interface PurchaseInput {
  organizerId: string;
  authorMembershipId: string;
  categoryId: string;
  cardId: string;
  closingDay: number;
  totalAmountCents: number;
  installmentCount: number;
  purchasedOn: string;
  description?: string | null;
}

/** A purchase written by its author under RLS, with its installments (app.write_installments). */
export async function arrangePurchase(
  appServer: Sql,
  author: TestPerson,
  input: PurchaseInput,
): Promise<string> {
  const id = randomUUID();
  await asPerson(appServer, author.id, async (tx) => {
    await insertPurchase(tx, id, input);
    await tx`select app.write_installments(${id}::uuid)`;
  });
  return id;
}

export function insertPurchase(tx: TxSql, id: string, input: PurchaseInput) {
  return tx`insert into app.installment_purchase (id, organizer_id, total_amount_cents,
                                                  installment_count, card_id, purchased_on,
                                                  first_installment_month, category_id,
                                                  description, author_membership_id,
                                                  closing_day_used, idempotency_key)
            values (${id}, ${input.organizerId}, ${input.totalAmountCents},
                    ${input.installmentCount}, ${input.cardId}, ${input.purchasedOn},
                    ${input.purchasedOn.slice(0, 7)}, ${input.categoryId},
                    ${input.description ?? null}, ${input.authorMembershipId}, ${input.closingDay},
                    ${randomUUID()})`;
}

/** The installments of a purchase, by number. */
export async function installmentsOf(admin: Sql, purchaseId: string) {
  return admin<{ number: number; amount: number; date: string; author: string }[]>`
    select installment_number as number, amount_cents as amount,
           to_char(occurred_on, 'YYYY-MM-DD') as date, author_membership_id as author
    from app.transaction
    where installment_purchase_id = ${purchaseId}
    order by installment_number`;
}

/** The occurrences of a series, by month. */
export async function occurrencesOf(admin: Sql, seriesId: string) {
  return admin<{ month: string; date: string; author: string; amount: number }[]>`
    select occurrence_month as month, to_char(occurred_on, 'YYYY-MM-DD') as date,
           author_membership_id as author, amount_cents as amount
    from app.transaction
    where recurring_series_id = ${seriesId}
    order by occurrence_month`;
}

/** Calls app.ensure_series_month as `person` and answers how many occurrences it wrote. */
export async function ensureAs(
  appServer: Sql,
  person: TestPerson,
  organizerId: string,
  month: string,
): Promise<number> {
  return asPerson(appServer, person.id, async (tx) => {
    const [row] = await tx<{ count: number }[]>`
      select app.ensure_series_month(${organizerId}::uuid, ${month}) as count`;
    return row!.count;
  });
}
