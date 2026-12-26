import { randomUUID } from "node:crypto";
import { asPerson, type Sql, type TxSql } from "./db";
import type { SplitCasa, SplitMember } from "./income-split";
import { arrangeCard, currentMonth } from "./ledger";

// Intent 261206, U3 arrangements against the local Supabase: expenses, series and purchases with
// "de quem é" written by a member under RLS (so the trigger decides the confirmation, BR3.6), the
// answer through app.answer_expense_confirmation, and the exit followed by the freeze and the
// refusal in one transaction, as the MembershipEnded subscribers do. Rows that only the database
// writes are read by the migration owner (`admin`).

export type OwnershipValue = "split" | "author" | "member";
export type LedgerTable = "transaction" | "recurring_series" | "installment_purchase";

export interface OwnershipState {
  ownership: OwnershipValue | null;
  owner: string | null;
  status: "pending" | "confirmed" | "refused" | null;
  answeredAt: string | null;
  revision: number;
  splitMode: "split" | "individual" | null;
}

export interface ExpenseInput {
  amountCents?: number;
  occurredOn?: string;
  ownership?: OwnershipValue | null;
  owner?: string | null;
  /** Only the previous delivery's code writes it (BR8.4). */
  splitMode?: "split" | "individual" | null;
  description?: string | null;
}

/** "YYYY-MM-10" of the current month of São Paulo. */
export async function todayIn(admin: Sql, day = 10): Promise<string> {
  return `${await currentMonth(admin)}-${String(day).padStart(2, "0")}`;
}

/** The INSERT of an expense, inside an open transaction of `author`. */
export async function insertExpense(
  tx: TxSql,
  casa: SplitCasa,
  author: SplitMember,
  input: ExpenseInput,
  occurredOn: string,
): Promise<string> {
  const id = randomUUID();
  await tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                        occurred_on, description, author_membership_id,
                                        idempotency_key, ownership, owner_membership_id,
                                        split_mode)
           values (${id}, ${casa.organizerId}, 'expense', ${input.amountCents ?? 10_000},
                   ${casa.categoryId}, ${input.occurredOn ?? occurredOn},
                   ${input.description ?? null}, ${author.membershipId}, ${randomUUID()},
                   ${input.ownership === undefined ? "split" : input.ownership},
                   ${input.owner ?? null}, ${input.splitMode ?? null})`;
  return id;
}

/** An expense written by `author` herself, under RLS. */
export async function recordAs(
  appServer: Sql,
  admin: Sql,
  casa: SplitCasa,
  author: SplitMember,
  input: ExpenseInput = {},
): Promise<string> {
  const occurredOn = input.occurredOn ?? (await todayIn(admin));
  return asPerson(appServer, author.person.id, (tx) =>
    insertExpense(tx, casa, author, input, occurredOn),
  );
}

/** An UPDATE of a ledger row by `writer`, under RLS; answers how many rows changed. */
export async function updateAs(
  appServer: Sql,
  writer: SplitMember,
  table: LedgerTable,
  id: string,
  changes: Record<string, string | number | null>,
): Promise<number> {
  return asPerson(appServer, writer.person.id, async (tx) => {
    const result = await tx`update ${tx(`app.${table}`)} set ${tx(changes)} where id = ${id}`;
    return result.count;
  });
}

/** The "de quem é" columns of a row, read by the migration owner. */
export async function stateOf(admin: Sql, table: LedgerTable, id: string): Promise<OwnershipState> {
  const [row] = await admin<OwnershipState[]>`
    select ownership, owner_membership_id as owner, confirmation_status as status,
           confirmation_answered_at::text as "answeredAt",
           confirmation_revision as revision, split_mode as "splitMode"
    from ${admin(`app.${table}`)} where id = ${id}`;
  if (!row) throw new Error(`no ${table} ${id}`);
  return row;
}

/** app.answer_expense_confirmation as `member`. */
export function answerAs(
  appServer: Sql,
  member: SplitMember,
  kind: "transaction" | "series" | "purchase",
  id: string,
  answer: string,
  revision: number,
): Promise<number> {
  return asPerson(appServer, member.person.id, async (tx) => {
    const [row] = await tx<{ count: number }[]>`
      select app.answer_expense_confirmation(${kind}, ${id}::uuid, ${answer}, ${revision}::integer)
        as count`;
    return row!.count;
  });
}

/** A monthly series of `author`, under RLS, starting in `startMonth`. */
export async function seriesAs(
  appServer: Sql,
  casa: SplitCasa,
  author: SplitMember,
  input: {
    startMonth: string;
    ownership?: OwnershipValue;
    owner?: string | null;
    amountCents?: number;
  },
): Promise<string> {
  const id = randomUUID();
  await asPerson(
    appServer,
    author.person.id,
    (tx) => tx`insert into app.recurring_series (id, organizer_id, kind, amount_cents, category_id,
                                                  day_of_month, start_month,
                                                  last_materialized_month, author_membership_id,
                                                  idempotency_key, ownership, owner_membership_id)
               values (${id}, ${casa.organizerId}, 'expense', ${input.amountCents ?? 20_000},
                       ${casa.categoryId}, 10, ${input.startMonth}, ${input.startMonth},
                       ${author.membershipId}, ${randomUUID()}, ${input.ownership ?? "split"},
                       ${input.owner ?? null})`,
  );
  return id;
}

/**
 * The first occurrence of a series is written as the repository does: an occurrence of the start
 * month, by `author`, copying the series' choice.
 */
export async function firstOccurrenceAs(
  appServer: Sql,
  casa: SplitCasa,
  author: SplitMember,
  seriesId: string,
  input: { month: string; ownership?: OwnershipValue; owner?: string | null; amountCents?: number },
): Promise<string> {
  const id = randomUUID();
  await asPerson(
    appServer,
    author.person.id,
    (tx) => tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                             occurred_on, author_membership_id, idempotency_key,
                                             recurring_series_id, occurrence_month, ownership,
                                             owner_membership_id)
               values (${id}, ${casa.organizerId}, 'expense', ${input.amountCents ?? 20_000},
                       ${casa.categoryId}, ${`${input.month}-10`}, ${author.membershipId},
                       ${randomUUID()}, ${seriesId}, ${input.month},
                       ${input.ownership ?? "split"}, ${input.owner ?? null})`,
  );
  return id;
}

/** app.ensure_series_month as `member`; answers how many occurrences it wrote. */
export function ensureMonthAs(
  appServer: Sql,
  member: SplitMember,
  organizerId: string,
  month: string,
): Promise<number> {
  return asPerson(appServer, member.person.id, async (tx) => {
    const [row] = await tx<{ count: number }[]>`
      select app.ensure_series_month(${organizerId}::uuid, ${month}) as count`;
    return row!.count;
  });
}

/** A purchase in `count` installments by `author`, with her own card, under RLS. */
export async function purchaseAs(
  appServer: Sql,
  casa: SplitCasa,
  author: SplitMember,
  input: {
    purchasedOn: string;
    ownership?: OwnershipValue;
    owner?: string | null;
    count?: number;
    totalAmountCents?: number;
  },
): Promise<string> {
  const cardId = await arrangeCard(appServer, author.person, { closingDay: 28 });
  const id = randomUUID();
  await asPerson(appServer, author.person.id, async (tx) => {
    await tx`insert into app.installment_purchase (id, organizer_id, total_amount_cents,
                                                   installment_count, card_id, purchased_on,
                                                   first_installment_month, category_id,
                                                   author_membership_id, closing_day_used,
                                                   idempotency_key, ownership,
                                                   owner_membership_id)
             values (${id}, ${casa.organizerId}, ${input.totalAmountCents ?? 30_000},
                     ${input.count ?? 3}, ${cardId}, ${input.purchasedOn},
                     ${input.purchasedOn.slice(0, 7)}, ${casa.categoryId}, ${author.membershipId},
                     28, ${randomUUID()}, ${input.ownership ?? "split"}, ${input.owner ?? null})`;
    await tx`select app.write_installments(${id}::uuid)`;
  });
  return id;
}

/** The ids and the "de quem é" of the rows a series or a purchase wrote, in order. */
export async function childrenOf(
  admin: Sql,
  parent: { seriesId?: string; purchaseId?: string },
): Promise<(OwnershipState & { id: string })[]> {
  return admin<(OwnershipState & { id: string })[]>`
    select id, ownership, owner_membership_id as owner, confirmation_status as status,
           confirmation_answered_at::text as "answeredAt", confirmation_revision as revision,
           split_mode as "splitMode"
    from app.transaction
    where recurring_series_id = ${parent.seriesId ?? null}
       or installment_purchase_id = ${parent.purchaseId ?? null}
    order by coalesce(occurrence_month, ''), coalesce(installment_number, 0)`;
}

/**
 * The exit of `target` and the reactions of IncomeSplit and Ledger, in one transaction of
 * `caller`, in the order of the subscribers (contract 10). Answers what the refusal returned.
 */
export function endFreezeAndRefuse(
  appServer: Sql,
  caller: SplitMember,
  target: SplitMember,
  reason: "left" | "removed" = "left",
): Promise<number> {
  return asPerson(appServer, caller.person.id, async (tx) => {
    await tx`select app.end_membership(${target.membershipId}::uuid, ${reason})`;
    await tx`select app.freeze_split_on_exit(${target.membershipId}::uuid, ${reason})`;
    const [row] = await tx<{ refused: number }[]>`
      select app.refuse_pending_on_exit(${target.membershipId}::uuid) as refused`;
    return row!.refused;
  });
}

/** Rows of the three tables with a given status for a membership, read by the migration owner. */
export async function countByStatus(admin: Sql, membershipId: string, status: string) {
  const [row] = await admin<{ count: number }[]>`
    select ((select count(*) from app.transaction
               where owner_membership_id = ${membershipId} and confirmation_status = ${status})
          + (select count(*) from app.recurring_series
               where owner_membership_id = ${membershipId} and confirmation_status = ${status})
          + (select count(*) from app.installment_purchase
               where owner_membership_id = ${membershipId} and confirmation_status = ${status}))::int
           as count`;
  return row!.count;
}
