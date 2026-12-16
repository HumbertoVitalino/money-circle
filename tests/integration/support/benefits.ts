import { randomUUID } from "node:crypto";
import { asPerson, type Sql, type TxSql } from "./db";
import type { SplitCasa, SplitMember } from "./income-split";

// Intent 261206, U7 arrangements against the local Supabase: benefits and recharges written by the
// person under Row Level Security (the column privileges of NFR2.44 and NFR2.45), expenses and
// series with the "Pago com" mark written as the Ledger repositories write them (so the trigger
// zz_paid_with_benefit_guard decides), and the restricted functions of Benefits. Rows only the
// database writes are read by the migration owner (`admin`).

export type BenefitKind = "vr" | "va";

/** A benefit of `personId`, inserted with her identity; answers its id. */
export function createBenefitAs(
  appServer: Sql,
  personId: string,
  kind: BenefitKind,
  name: string = kind.toUpperCase(),
): Promise<string> {
  return asPerson(appServer, personId, async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into app.benefit (kind, name) values (${kind}, ${name}) returning id`;
    return row!.id;
  });
}

/** A recharge of `personId` (BR1.3); answers its id. */
export function rechargeAs(
  appServer: Sql,
  personId: string,
  benefitId: string,
  call: { amountCents: number; rechargedOn: string; key?: string },
): Promise<string> {
  return asPerson(appServer, personId, async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      insert into app.benefit_recharge (benefit_id, amount_cents, recharged_on, idempotency_key)
      values (${benefitId}, ${call.amountCents}, ${call.rechargedOn}, ${call.key ?? randomUUID()})
      returning id`;
    return row!.id;
  });
}

/** app.archive_benefit or app.restore_benefit as `personId`. */
export function archiveAs(
  appServer: Sql,
  personId: string,
  benefitId: string,
  restore = false,
): Promise<unknown> {
  return asPerson(appServer, personId, (tx) =>
    restore
      ? tx`select app.restore_benefit(${benefitId}::uuid)`
      : tx`select app.archive_benefit(${benefitId}::uuid)`,
  );
}

export interface BalanceRow {
  benefit_id: string;
  recharged: number;
  spent: number;
  balance: number;
}

/** app.my_benefit_balances as `personId`. */
export function balancesAs(appServer: Sql, personId: string): Promise<BalanceRow[]> {
  return asPerson(appServer, personId, async (tx) => {
    const rows = await tx<
      { benefit_id: string; recharged: string; spent: string; balance: string }[]
    >`select benefit_id, recharged_cents::text as recharged, spent_cents::text as spent,
             balance_cents::text as balance
      from app.my_benefit_balances()`;
    return rows.map((r) => ({
      benefit_id: r.benefit_id,
      recharged: Number(r.recharged),
      spent: Number(r.spent),
      balance: Number(r.balance),
    }));
  });
}

export interface UsageRow {
  organizer_id: string | null;
  category_id: string | null;
  total: number;
  count: number;
}

/** app.my_benefit_usage as `personId`. */
export function usageAs(
  appServer: Sql,
  personId: string,
  benefitId: string,
  month: string,
): Promise<UsageRow[]> {
  return asPerson(appServer, personId, async (tx) => {
    const rows = await tx<
      { organizer_id: string | null; category_id: string | null; total: string; count: number }[]
    >`select organizer_id, category_id, total_cents::text as total, count
      from app.my_benefit_usage(${benefitId}::uuid, ${month})`;
    return rows.map((r) => ({ ...r, total: Number(r.total) }));
  });
}

export interface PaidExpenseInput {
  benefitId: string | null;
  amountCents?: number;
  occurredOn: string;
  ownership?: "split" | "author" | "member" | null;
  owner?: string | null;
  cardId?: string | null;
}

/** The INSERT of an expense with the mark, inside an open transaction of `author`. */
export async function insertPaidExpense(
  tx: TxSql,
  organizerId: string,
  categoryId: string,
  authorMembershipId: string,
  input: PaidExpenseInput,
): Promise<string> {
  const id = randomUUID();
  await tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                        occurred_on, author_membership_id, idempotency_key,
                                        ownership, owner_membership_id, card_id,
                                        paid_with_benefit_id)
           values (${id}, ${organizerId}, 'expense', ${input.amountCents ?? 6_000}, ${categoryId},
                   ${input.occurredOn}, ${authorMembershipId}, ${randomUUID()},
                   ${input.ownership === undefined ? "author" : input.ownership},
                   ${input.owner ?? null}, ${input.cardId ?? null}, ${input.benefitId})`;
  return id;
}

/** An expense of the Casa by `author`, paid with `benefitId`, under RLS. */
export function casaPaidAs(
  appServer: Sql,
  casa: SplitCasa,
  author: SplitMember,
  input: PaidExpenseInput,
): Promise<string> {
  return asPerson(appServer, author.person.id, (tx) =>
    insertPaidExpense(tx, casa.organizerId, casa.categoryId, author.membershipId, input),
  );
}

/** An expense of her "Pessoal" (no ownership), paid with `benefitId`, under RLS. */
export function personalPaidAs(
  appServer: Sql,
  member: SplitMember,
  input: Omit<PaidExpenseInput, "ownership" | "owner">,
): Promise<string> {
  const space = member.person.space;
  return asPerson(appServer, member.person.id, (tx) =>
    insertPaidExpense(tx, space.organizerId, space.expenseCategoryId, space.membershipId, {
      ...input,
      ownership: null,
    }),
  );
}

/** A monthly series of the Casa by `author`, "Só minha", paid with `benefitId`, under RLS. */
export async function paidSeriesAs(
  appServer: Sql,
  casa: SplitCasa,
  author: SplitMember,
  input: { startMonth: string; benefitId: string | null; amountCents?: number },
): Promise<string> {
  const id = randomUUID();
  await asPerson(
    appServer,
    author.person.id,
    (tx) => tx`insert into app.recurring_series (id, organizer_id, kind, amount_cents, category_id,
                                                  day_of_month, start_month,
                                                  last_materialized_month, author_membership_id,
                                                  idempotency_key, ownership, paid_with_benefit_id)
               values (${id}, ${casa.organizerId}, 'expense', ${input.amountCents ?? 2_000},
                       ${casa.categoryId}, 10, ${input.startMonth}, ${input.startMonth},
                       ${author.membershipId}, ${randomUUID()}, 'author', ${input.benefitId})`,
  );
  return id;
}

/** The mark of a row of `table`, read by the migration owner. */
export async function markOf(
  admin: Sql,
  table: "transaction" | "recurring_series",
  id: string,
): Promise<string | null> {
  const rows =
    table === "transaction"
      ? await admin<{ mark: string | null }[]>`
          select paid_with_benefit_id as mark from app.transaction where id = ${id}`
      : await admin<{ mark: string | null }[]>`
          select paid_with_benefit_id as mark from app.recurring_series where id = ${id}`;
  return rows[0]?.mark ?? null;
}

/** Whether the benefit is archived, read by the migration owner. */
export async function isArchived(admin: Sql, benefitId: string): Promise<boolean> {
  const [row] = await admin<{ archived: boolean }[]>`
    select archived_at is not null as archived from app.benefit where id = ${benefitId}`;
  return row!.archived;
}
