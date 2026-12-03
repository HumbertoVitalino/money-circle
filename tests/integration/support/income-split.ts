import { randomUUID } from "node:crypto";
import { asPerson, type Sql, type TxSql } from "./db";
import { arrangeMember, arrangeNamedPerson, arrangeShared, type NamedPerson } from "./organizers";

// U6 arrangements against the local Supabase: a shared organizer with several members, consents,
// incomes written by each person under RLS, split expenses, and the exit of a member followed by
// the freeze in one transaction, as the MembershipEnded reaction does. Bulk volumes are written by
// the migration owner (`admin`), as the test instructions say.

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

/** The consent and the visibility of a member, written by herself (BR20.5, BR20.6). */
export function giveConsent(
  appServer: Sql,
  casa: SplitCasa,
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

/** The upsert the income repository runs, with the person's own identity (NFR9.27). */
export function upsertIncome(
  tx: TxSql,
  casa: { organizerId: string },
  member: SplitMember,
  month: string,
  amountCents: number,
) {
  return tx`insert into app.monthly_income (organizer_id, membership_id, month, amount_cents)
            values (${casa.organizerId}, ${member.membershipId}, ${month}, ${amountCents})
            on conflict (membership_id, month)
            do update set amount_cents = excluded.amount_cents, updated_at = now()`;
}

/** A member reports her income of a month (written by herself). */
export function reportIncome(
  appServer: Sql,
  casa: SplitCasa,
  member: SplitMember,
  month: string,
  amountCents: number,
): Promise<unknown> {
  return asPerson(appServer, member.person.id, (tx) =>
    upsertIncome(tx, casa, member, month, amountCents),
  );
}

/** Consent of every member, and one income each for every month given. */
export async function arrangeIncomes(
  appServer: Sql,
  casa: SplitCasa,
  incomes: { month: string; amounts: number[] }[],
): Promise<void> {
  for (const member of casa.members) await giveConsent(appServer, casa, member);
  for (const { month, amounts } of incomes) {
    for (const [index, member] of casa.members.entries()) {
      const amount = amounts[index];
      if (amount !== undefined) await reportIncome(appServer, casa, member, month, amount);
    }
  }
}

/** An expense of the month with its split mark, written by the migration owner. */
export async function arrangeExpense(
  admin: Sql,
  casa: SplitCasa,
  input: {
    month: string;
    amountCents: number;
    splitMode?: "split" | "individual";
    kind?: "expense" | "income";
    day?: number;
  },
): Promise<string> {
  const id = randomUUID();
  const kind = input.kind ?? "expense";
  const categoryId =
    kind === "expense"
      ? casa.categoryId
      : (
          await admin<{ id: string }[]>`
            insert into app.category (organizer_id, name, kind, is_default, sort_order)
            values (${casa.organizerId}, ${`Renda ${randomUUID().slice(0, 6)}`}, 'income', false, 9)
            returning id`
        )[0]!.id;
  await admin`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                           occurred_on, author_membership_id, idempotency_key,
                                           split_mode)
              values (${id}, ${casa.organizerId}, ${kind}, ${input.amountCents}, ${categoryId},
                      ${`${input.month}-${String(input.day ?? 10).padStart(2, "0")}`},
                      ${casa.members[0]!.membershipId}, ${randomUUID()},
                      ${kind === "expense" ? (input.splitMode ?? "split") : null})`;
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

/** How many incomes and preferences a membership still has. */
export async function leftoversOf(admin: Sql, membershipId: string) {
  const [row] = await admin<{ incomes: number; settings: number }[]>`
    select (select count(*)::int from app.monthly_income where membership_id = ${membershipId})
             as incomes,
           (select count(*)::int from app.income_sharing_settings
              where membership_id = ${membershipId}) as settings`;
  return row!;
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
