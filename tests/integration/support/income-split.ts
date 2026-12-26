import { randomUUID } from "node:crypto";
import { asPerson, type Sql, type TxSql } from "./db";
import { arrangeMember, arrangeNamedPerson, arrangeShared, type NamedPerson } from "./organizers";

// IncomeSplit arrangements against the local Supabase: a shared organizer with several members,
// consents, profile income sources written by each person under RLS (intent 261206, U1: the income
// belongs to the person, ADR-016), split expenses, and the exit of a member followed by the freeze
// in one transaction, as the MembershipEnded reaction does. Bulk volumes and dates in the past
// are arranged by the migration owner (`admin`), as the test instructions say.

export interface SplitMember {
  person: NamedPerson;
  membershipId: string;
}

export interface SplitCasa {
  organizerId: string;
  categoryId: string;
  /** The owner first, then the members in the order they joined. */
  members: SplitMember[];
}

/** A shared "Casa" owned by the first name, with the others as members joined in order. */
export async function arrangeSplitCasa(
  appServer: Sql,
  admin: Sql,
  names: string[],
): Promise<SplitCasa> {
  const [ownerName, ...others] = names;
  const owner = await arrangeNamedPerson(appServer, admin, "o", ownerName ?? "Ana");
  const shared = await arrangeShared(appServer, owner, "Casa");
  const categoryId = randomUUID();
  await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
              values (${categoryId}, ${shared.organizerId}, 'Moradia', 'expense', true, 0)`;
  const members: SplitMember[] = [{ person: owner, membershipId: shared.ownerMembershipId }];
  for (const [index, name] of others.entries()) {
    const person = await arrangeNamedPerson(appServer, admin, `m${index}`, name);
    const membershipId = await arrangeMember(
      admin,
      shared.organizerId,
      person,
      new Date(Date.now() + (index + 1) * 1_000),
    );
    members.push({ person, membershipId });
  }
  return { organizerId: shared.organizerId, categoryId, members };
}

/**
 * The freeze looks at the months from the organizer's creation month (NFR1.8): tests that freeze
 * past months move the creation back, as the migration owner.
 */
export async function backdateOrganizer(
  admin: Sql,
  organizerId: string,
  month: string,
): Promise<void> {
  await admin`update app.organizer
              set created_at = (${`${month}-15`}::date)::timestamptz
              where id = ${organizerId}`;
}

/** The consent and the visibility of a member, written by herself (BR3.1, BR3.2). */
export function giveConsent(
  appServer: Sql,
  casa: { organizerId: string },
  member: SplitMember,
  visibility: "proportion" | "amount" = "proportion",
): Promise<unknown> {
  return asPerson(
    appServer,
    member.person.id,
    (tx) => tx`insert into app.income_sharing_settings (membership_id, organizer_id, visibility)
               values (${member.membershipId}, ${casa.organizerId}, ${visibility})`,
  );
}

/** "YYYY-MM" → the first day of the month, as the income tables store it. */
export function firstDay(month: string): string {
  return `${month}-01`;
}

/** The per-person lock every write of sources takes first (BR2.8), as the repository does. */
export function lockProfile(tx: TxSql, personId: string) {
  return tx`select 1 from app.user_profile where person_id = ${personId} for no key update`;
}

/**
 * A source written by the person herself, as the repository does: the lock, the source and its
 * first amount row from the start month (BR1.3, BR1.5).
 */
export async function insertSource(
  tx: TxSql,
  personId: string,
  input: { startMonth: string; amountCents: number; name?: string; endMonth?: string },
): Promise<string> {
  await lockProfile(tx, personId);
  const [row] = await tx<{ id: string }[]>`
    insert into app.income_source (person_id, name, start_month)
    values (${personId}, ${input.name ?? "Salário"}, ${firstDay(input.startMonth)})
    returning id`;
  const id = row!.id;
  await tx`insert into app.income_source_amount (source_id, from_month, amount_cents)
           values (${id}, ${firstDay(input.startMonth)}, ${input.amountCents})`;
  if (input.endMonth) {
    await tx`update app.income_source set end_month = ${firstDay(input.endMonth)} where id = ${id}`;
  }
  return id;
}

/** A source of `member`, written by herself. */
export function addSource(
  appServer: Sql,
  member: { person: { id: string } } | { id: string },
  input: { startMonth: string; amountCents: number; name?: string; endMonth?: string },
): Promise<string> {
  const personId = "person" in member ? member.person.id : member.id;
  return asPerson(appServer, personId, (tx) => insertSource(tx, personId, input));
}

/** BR1.6: the default amount of a source from a month on (replaces the row of that month). */
export function changeSourceAmount(
  appServer: Sql,
  member: SplitMember,
  sourceId: string,
  fromMonth: string,
  amountCents: number,
): Promise<unknown> {
  return asPerson(appServer, member.person.id, async (tx) => {
    await lockProfile(tx, member.person.id);
    return tx`insert into app.income_source_amount (source_id, from_month, amount_cents)
              values (${sourceId}, ${firstDay(fromMonth)}, ${amountCents})
              on conflict (source_id, from_month) do update set amount_cents = excluded.amount_cents`;
  });
}

/**
 * Consent of every member and one source each, from `startMonth`, with the amounts in the order
 * of the members (an amount `undefined` leaves that member without a source).
 */
export async function arrangeIncomes(
  appServer: Sql,
  casa: SplitCasa,
  startMonth: string,
  amounts: (number | undefined)[],
): Promise<string[]> {
  const sources: string[] = [];
  for (const member of casa.members) await giveConsent(appServer, casa, member);
  for (const [index, member] of casa.members.entries()) {
    const amount = amounts[index];
    if (amount !== undefined) {
      sources.push(await addSource(appServer, member, { startMonth, amountCents: amount }));
    }
  }
  return sources;
}

/**
 * An expense of the month with its "de quem é" (intent 261206 U3: Dividida or Só de quem lançou),
 * written by the migration owner.
 */
export async function arrangeExpense(
  admin: Sql,
  casa: SplitCasa,
  input: {
    month: string;
    amountCents: number;
    ownership?: "split" | "author";
    day?: number;
  },
): Promise<string> {
  const id = randomUUID();
  await admin`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                           occurred_on, author_membership_id, idempotency_key,
                                           ownership)
              values (${id}, ${casa.organizerId}, 'expense', ${input.amountCents}, ${casa.categoryId},
                      ${`${input.month}-${String(input.day ?? 10).padStart(2, "0")}`},
                      ${casa.members[0]!.membershipId}, ${randomUUID()},
                      ${input.ownership ?? "split"})`;
  return id;
}

/**
 * An expense with the split mark of U6, for the migration tests that reset the database to a
 * structure before intent 261206 U3 (no `ownership` column yet); `split_mode` stays only there
 * and in the bridge tests of U3.
 */
export async function arrangeLegacyExpense(
  admin: Sql,
  casa: SplitCasa,
  input: {
    month: string;
    amountCents: number;
    splitMode?: "split" | "individual";
    day?: number;
  },
): Promise<string> {
  const id = randomUUID();
  await admin`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                           occurred_on, author_membership_id, idempotency_key,
                                           split_mode)
              values (${id}, ${casa.organizerId}, 'expense', ${input.amountCents}, ${casa.categoryId},
                      ${`${input.month}-${String(input.day ?? 10).padStart(2, "0")}`},
                      ${casa.members[0]!.membershipId}, ${randomUUID()},
                      ${input.splitMode ?? "split"})`;
  return id;
}

/** The exit of a member and the freeze, in one transaction of `caller` (as the reaction does). */
export function endAndFreeze(
  appServer: Sql,
  caller: SplitMember,
  target: SplitMember,
  reason: "left" | "removed" = "left",
): Promise<number> {
  return asPerson(appServer, caller.person.id, async (tx) => {
    await tx`select app.end_membership(${target.membershipId}::uuid, ${reason})`;
    const [row] = await tx<{ frozen: number }[]>`
      select app.freeze_split_on_exit(${target.membershipId}::uuid, ${reason}) as frozen`;
    return row!.frozen;
  });
}

export interface FrozenMonth {
  month: string;
  total: number;
  reason: string;
  shares: { membershipId: string; basisPoints: number; shareCents: number }[];
}

/** The frozen months of the organizer, read by the migration owner. */
export async function frozenMonthsOf(admin: Sql, organizerId: string): Promise<FrozenMonth[]> {
  const snapshots = await admin<{ id: string; month: string; total: string; reason: string }[]>`
    select id, month, split_total_cents::text as total, reason from app.split_snapshot
    where organizer_id = ${organizerId} order by month`;
  const result: FrozenMonth[] = [];
  for (const s of snapshots) {
    const shares = await admin<{ membershipId: string; basisPoints: number; shareCents: string }[]>`
      select membership_id as "membershipId", proportion_basis_points as "basisPoints",
             share_cents::text as "shareCents"
      from app.split_snapshot_share where snapshot_id = ${s.id}
      order by proportion_basis_points desc, membership_id`;
    result.push({
      month: s.month,
      total: Number(s.total),
      reason: s.reason,
      shares: shares.map((x) => ({ ...x, shareCents: Number(x.shareCents) })),
    });
  }
  return result;
}

/** How many preferences a membership still has, and how many sources its person has. */
export async function leftoversOf(admin: Sql, membershipId: string, personId: string) {
  const [row] = await admin<{ settings: number; sources: number }[]>`
    select (select count(*)::int from app.income_sharing_settings
              where membership_id = ${membershipId}) as settings,
           (select count(*)::int from app.income_source where person_id = ${personId}) as sources`;
  return row!;
}

/**
 * The volume of the U1 scalability and performance targets (NFR1.2–NFR1.7), written in bulk by
 * the migration owner: `member` with the consent in `casa` and `count` open sources from
 * `firstMonth`, each with `changes` amount rows a month apart; `ended` more sources that ended
 * before the current month.
 */
export async function arrangeBulkSources(
  admin: Sql,
  casa: SplitCasa,
  member: SplitMember,
  input: { firstMonth: string; count: number; changes: number; ended?: number },
): Promise<void> {
  const ended = input.ended ?? 0;
  await admin`
    with s as (
      insert into app.income_source (person_id, name, start_month, end_month)
      select ${member.person.id}::uuid, 'Fonte ' || g, ${`${input.firstMonth}-01`}::date,
             case when g > ${input.count}
                  then (${`${input.firstMonth}-01`}::date
                        + make_interval(months => ${input.changes}))::date
             end
      from generate_series(1, ${input.count + ended}) as g
      returning id, start_month
    )
    insert into app.income_source_amount (source_id, from_month, amount_cents)
    select s.id, (s.start_month + make_interval(months => k))::date,
           100000 + ((k * 7919 + 13) % 900000)
    from s, generate_series(0, ${input.changes - 1}) as k`;
  await admin`insert into app.income_sharing_settings (membership_id, organizer_id)
              values (${member.membershipId}, ${casa.organizerId})
              on conflict (membership_id) do nothing`;
}

/** `vacuum analyze` of each table, so the planner sees the arranged volume. */
export async function vacuumAnalyze(admin: Sql, tables: string[]): Promise<void> {
  for (const table of tables) await admin.unsafe(`vacuum analyze ${table}`);
}

/** app.month_split as `member`, parsed. */
export function monthSplitAs(
  appServer: Sql,
  member: SplitMember,
  organizerId: string,
  month: string,
): Promise<Record<string, unknown>> {
  return asPerson(appServer, member.person.id, async (tx) => {
    const [row] = await tx<{ split: Record<string, unknown> }[]>`
      select app.month_split(${organizerId}::uuid, ${month}) as split`;
    return row!.split;
  });
}
