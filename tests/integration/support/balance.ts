import { randomUUID } from "node:crypto";
import { asPerson, type Sql } from "./db";
import type { SplitCasa, SplitMember } from "./income-split";

// Intent 261206, U4 arrangements against the local Supabase: the starting wealth and the welcome
// mark written through their functions, the restricted reads called with each person's identity,
// the windows of private.my_membership_windows (read by the migration owner with the person's
// claims, since no client role executes it) and expenses of a given category and owner.

export interface WealthRow {
  amount_cents: number;
  start_month: string;
  created: boolean;
}

/** app.set_my_starting_wealth as `personId`. */
export async function setWealthAs(
  appServer: Sql,
  personId: string,
  amountCents: number | null,
): Promise<WealthRow> {
  return asPerson(appServer, personId, async (tx) => {
    const [row] = await tx<(Omit<WealthRow, "amount_cents"> & { amount_cents: string })[]>`
      select amount_cents::text as amount_cents,
             to_char(start_month, 'YYYY-MM-DD') as start_month, created
      from app.set_my_starting_wealth(${amountCents}::bigint)`;
    return { ...row!, amount_cents: Number(row!.amount_cents) };
  });
}

/** app.defer_my_welcome as `personId`; answers the stored moment as text. */
export async function deferWelcomeAs(appServer: Sql, personId: string): Promise<string> {
  return asPerson(appServer, personId, async (tx) => {
    const [row] = await tx<{ at: string }[]>`select app.defer_my_welcome()::text as at`;
    return row!.at;
  });
}

export interface ShareInputDbRow {
  organizer_id: string;
  organizer_kind: string;
  month: string;
  category_id: string | null;
  amount_cents: number;
  rule: string;
  left_organizer: boolean;
}

/** app.my_share_inputs as `personId`. */
export async function shareInputsAs(
  appServer: Sql,
  personId: string,
  from: string,
  to: string,
): Promise<ShareInputDbRow[]> {
  return asPerson(appServer, personId, async (tx) => {
    const rows = await tx<ShareInputDbRow[]>`
      select organizer_id, organizer_kind, month, category_id, amount_cents::text as amount_cents,
             rule, left_organizer
      from app.my_share_inputs(${from}, ${to})`;
    return rows.map((r) => ({ ...r, amount_cents: Number(r.amount_cents) }));
  });
}

export interface MonthSplitDbRow {
  organizer_id: string;
  month: string;
  status: string;
  proportion_basis_points: number | null;
  share_cents: number | null;
  has_split_expenses: boolean;
  missing: { label: string | null; reason: string; isCaller: boolean }[];
}

/** app.my_month_splits as `personId`. */
export async function monthSplitsAs(
  appServer: Sql,
  personId: string,
  from: string,
  to: string,
): Promise<MonthSplitDbRow[]> {
  return asPerson(appServer, personId, async (tx) => {
    const rows = await tx<
      (Omit<MonthSplitDbRow, "share_cents"> & { share_cents: string | null })[]
    >`
      select organizer_id, month, status, proportion_basis_points, share_cents::text as share_cents,
             has_split_expenses, missing
      from app.my_month_splits(${from}, ${to})`;
    return rows.map((r) => ({
      ...r,
      share_cents: r.share_cents === null ? null : Number(r.share_cents),
    }));
  });
}

export interface LeftSplitDbRow {
  organizer_id: string;
  month: string;
  status: string;
  proportion_basis_points: number | null;
  share_cents: number | null;
}

/** app.my_left_month_splits as `personId`. */
export async function leftSplitsAs(
  appServer: Sql,
  personId: string,
  from: string,
  to: string,
): Promise<LeftSplitDbRow[]> {
  return asPerson(appServer, personId, async (tx) => {
    const rows = await tx<(Omit<LeftSplitDbRow, "share_cents"> & { share_cents: string | null })[]>`
      select organizer_id, month, status, proportion_basis_points, share_cents::text as share_cents
      from app.my_left_month_splits(${from}, ${to})`;
    return rows.map((r) => ({
      ...r,
      share_cents: r.share_cents === null ? null : Number(r.share_cents),
    }));
  });
}

export interface WindowRow {
  organizer_id: string;
  membership_id: string;
  from_month: string | null;
  to_month: string | null;
  ended: boolean;
}

/** private.my_membership_windows with `personId`'s claims, read by the migration owner. */
export async function windowsOf(admin: Sql, personId: string): Promise<WindowRow[]> {
  return admin.begin(async (tx) => {
    const claims = JSON.stringify({ sub: personId, role: "authenticated" });
    await tx`select set_config('request.jwt.claims', ${claims}, true)`;
    return tx<WindowRow[]>`
      select organizer_id, membership_id, to_char(from_month, 'YYYY-MM') as from_month,
             to_char(to_month, 'YYYY-MM') as to_month, ended
      from private.my_membership_windows()
      order by organizer_id, ended desc, from_month nulls first`;
  }) as Promise<WindowRow[]>;
}

/** The exit of `target` decided by `caller` (left or removed), as the reaction does. */
export function endMembershipAs(
  appServer: Sql,
  caller: SplitMember,
  target: SplitMember,
  reason: "left" | "removed" | "account-deleted" = "left",
): Promise<unknown> {
  return asPerson(appServer, caller.person.id, async (tx) => {
    await tx`select app.end_membership(${target.membershipId}::uuid, ${reason})`;
    if (reason !== "account-deleted") {
      await tx`select app.freeze_split_on_exit(${target.membershipId}::uuid, ${reason})`;
    }
  });
}

/** Moves the ended_at and the exit month of an ended membership back to `month` (owner). */
export async function backdateExit(admin: Sql, membershipId: string, month: string) {
  await admin`update app.membership set ended_at = (${`${month}-20`}::date)::timestamptz
              where id = ${membershipId}`;
  await admin`update app.membership_exit set ended_month = ${`${month}-01`}::date
              where membership_id = ${membershipId}`;
}

/** Moves the joining date of a membership to the 5th of `month` (owner). */
export async function backdateJoin(admin: Sql, membershipId: string, month: string) {
  await admin`update app.membership set joined_at = (${`${month}-05`}::date)::timestamptz
              where id = ${membershipId}`;
}

/** A second category of the organizer, written by the owner. */
export async function arrangeCategory(admin: Sql, organizerId: string, name: string) {
  const id = randomUUID();
  await admin`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
              values (${id}, ${organizerId}, ${name}, 'expense', false, 9)`;
  return id;
}

export interface OwnedExpense {
  month: string;
  amountCents: number;
  author: SplitMember;
  ownership: "split" | "author" | "member";
  owner?: SplitMember;
  status?: "pending" | "confirmed" | "refused";
  categoryId?: string;
  day?: number;
}

/**
 * An expense with any "de quem é" and confirmation, written by the migration owner (the trigger
 * decides the status only for writes under RLS, so the owner writes the final state directly).
 */
export async function arrangeOwned(
  admin: Sql,
  casa: SplitCasa,
  input: OwnedExpense,
): Promise<string> {
  const id = randomUUID();
  await admin.begin(async (tx) => {
    // The restricted path of the ownership guard (U3): the row stays as written.
    await tx`select set_config('app.ledger_confirmation_write', 'on', true)`;
    await tx`insert into app.transaction (id, organizer_id, kind, amount_cents, category_id,
                                          occurred_on, author_membership_id, idempotency_key,
                                          ownership, owner_membership_id, confirmation_status)
             values (${id}, ${casa.organizerId}, 'expense', ${input.amountCents},
                     ${input.categoryId ?? casa.categoryId},
                     ${`${input.month}-${String(input.day ?? 10).padStart(2, "0")}`},
                     ${input.author.membershipId}, ${randomUUID()}, ${input.ownership},
                     ${input.owner?.membershipId ?? null},
                     ${input.ownership === "member" ? (input.status ?? "pending") : null})`;
  });
  return id;
}

/** Freezes a month of the organizer with the given shares (owner), as an exit would. */
export async function arrangeSnapshot(
  admin: Sql,
  casa: SplitCasa,
  month: string,
  totalCents: number,
  shares: { member: SplitMember; basisPoints: number; shareCents: number }[],
): Promise<void> {
  const id = randomUUID();
  await admin`insert into app.split_snapshot (id, organizer_id, month, split_total_cents,
                                              reason_membership_id, reason)
              values (${id}, ${casa.organizerId}, ${month}, ${totalCents},
                      ${casa.members[0]!.membershipId}, 'consent-withdrawn')`;
  for (const share of shares) {
    await admin`insert into app.split_snapshot_share (snapshot_id, membership_id,
                                                      proportion_basis_points, share_cents)
                values (${id}, ${share.member.membershipId}, ${share.basisPoints},
                        ${share.shareCents})`;
  }
}
