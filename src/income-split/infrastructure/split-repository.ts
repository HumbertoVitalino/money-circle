// IncomeSplit infrastructure: the restricted paths of the database (security-design.md,
// "Caminhos restritos"), called inside the person's transaction. Each function checks the caller
// by itself; a refusal raises an error that rolls the whole transaction back.
// - app.month_split: with app.freeze_split_on_exit, the only reader of the members' profile
//   incomes (intent 261206, U1; contract 11). It answers proportions, ready or not with what is
//   missing, shares and the month total only of the members who chose to show it; the hidden
//   income never leaves the database (ADR-016, BR2.5). Its answer is parsed here, at the
//   boundary, and anything unexpected is a defect.
// - app.freeze_split_on_exit, app.withdraw_income_consent, app.delete_organizer_income_split: the
//   freeze, the consent withdrawal and the OrganizerDeleted cleanup (BR20.6, BR20.9, BR20.13).
// The frozen months are also read directly, under RLS, by the active members.
// Intent 261206, U4: app.my_month_splits and app.my_left_month_splits, the caller's own share of
// each month, parsed by closed schemas as the answer of app.month_split (contract 11; NFR2.25).
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { FreezeReason, MonthSplitStatus } from "@/income-split/domain/month-split";
import type { PersonTx } from "@/platform/db/person-transaction";
import { splitSnapshot } from "@/platform/db/schema";
import { centsFromDb } from "@/shared-kernel/money";

const cents = z.coerce.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);

const memberLine = z.object({
  membershipId: z.uuid(),
  reported: z.boolean(),
  missingReason: z.enum(["no-income", "no-consent"]).nullable().optional(),
  incomeCents: cents.nullable().optional(),
  proportionBasisPoints: z.number().int().min(0).max(10_000).nullable().optional(),
  shareCents: cents.nullable().optional(),
});

const freezeReason = z.enum(["left", "removed", "account-deleted", "consent-withdrawn"]);

const monthSplitAnswer = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("frozen"),
    month: z.string(),
    splitTotalCents: cents,
    frozenAt: z.string(),
    reason: freezeReason,
    reasonMembershipId: z.uuid(),
    members: z.array(memberLine),
  }),
  z.object({
    status: z.enum(["missing", "no-split", "complete"]),
    month: z.string(),
    splitTotalCents: cents,
    members: z.array(memberLine),
  }),
]);

/** BR2.2: what a member who is not ready is missing. */
export type MissingReason = "no-income" | "no-consent";

/** One member's line of the month, as the database answers it (contract 11). */
export interface MemberSplitLine {
  membershipId: string;
  /** Ready: income above zero in the month and the consent (BR2.2). */
  reported: boolean;
  missingReason: MissingReason | null;
  /** The month total, only when the member chose to show it ("o valor"); never a source. */
  incomeCents: number | null;
  proportionBasisPoints: number | null;
  shareCents: number | null;
}

export interface MonthSplitAnswer {
  status: MonthSplitStatus;
  month: string;
  splitTotalCents: number;
  members: MemberSplitLine[];
  /** Only for a frozen month (BR20.9). */
  frozen: { reason: FreezeReason; reasonMembershipId: string; frozenAt: string } | null;
}

export class UnexpectedSplitAnswerError extends Error {
  override readonly name = "UnexpectedSplitAnswerError";
  constructor() {
    super("app.month_split answered an unexpected shape");
  }
}

/** Parses the jsonb of app.month_split; exported for the tests of the boundary. */
export function parseMonthSplit(value: unknown): MonthSplitAnswer {
  let json = value;
  if (typeof value === "string") {
    try {
      json = JSON.parse(value) as unknown;
    } catch {
      throw new UnexpectedSplitAnswerError();
    }
  }
  const parsed = monthSplitAnswer.safeParse(json);
  if (!parsed.success) throw new UnexpectedSplitAnswerError();
  const answer = parsed.data;
  return {
    status: answer.status,
    month: answer.month,
    splitTotalCents: answer.splitTotalCents,
    members: answer.members.map((m) => ({
      membershipId: m.membershipId,
      reported: m.reported,
      missingReason: m.missingReason ?? null,
      incomeCents: m.incomeCents ?? null,
      proportionBasisPoints: m.proportionBasisPoints ?? null,
      shareCents: m.shareCents ?? null,
    })),
    frozen:
      answer.status === "frozen"
        ? {
            reason: answer.reason,
            reasonMembershipId: answer.reasonMembershipId,
            frozenAt: answer.frozenAt,
          }
        : null,
  };
}

export interface FrozenMark {
  reason: FreezeReason;
  reasonMembershipId: string;
}

export interface SplitRepository {
  /** app.month_split (NFR1.21: one call, after the month was ensured). */
  monthSplit(organizerId: string, month: string): Promise<MonthSplitAnswer>;
  /** Whether the month is frozen, read under RLS (BR20.11). */
  findFrozen(organizerId: string, month: string): Promise<FrozenMark | null>;
  /** app.freeze_split_on_exit; answers how many months were frozen. */
  freezeOnExit(
    membershipId: string,
    reason: "left" | "removed" | "account-deleted",
  ): Promise<number>;
  /** app.withdraw_income_consent; answers how many months were frozen. */
  withdrawConsent(organizerId: string): Promise<number>;
  /** app.delete_organizer_income_split. */
  deleteOrganizerIncomeSplit(organizerId: string): Promise<void>;
  /**
   * U2 (BR3.5): app.my_month_split_targets, the splits of `month` that the caller's income changes
   * and whether each is frozen there; one call (NFR1.17). Never an income nor another member.
   */
  monthTargets(month: string): Promise<SplitTarget[]>;
  /**
   * Intent 261206, U4 (contract 11; NFR2.25): app.my_month_splits, the caller's own share of each
   * month of her active shared organizers in [from, to]. One call (NFR1.34).
   */
  myMonthSplits(from: string, to: string): Promise<MyMonthSplitRow[]>;
  /** U4 (contract 11; NFR2.24 (2)): app.my_left_month_splits, the organizers she left. */
  myLeftMonthSplits(from: string, to: string): Promise<MyLeftMonthSplitRow[]>;
}

/** U4 (BR2.2): who is missing in a waiting month, as app.my_month_splits answers it. */
export interface MissingMemberRow {
  label: string;
  reason: MissingReason;
  isCaller: boolean;
}

/** U4: one month of an active shared organizer (contract 11, app.my_month_splits). */
export type MyMonthSplitRow =
  | {
      organizerId: string;
      month: string;
      status: "complete" | "frozen";
      proportionBasisPoints: number;
      shareCents: number;
      hasSplitExpenses: boolean;
    }
  | {
      organizerId: string;
      month: string;
      status: "waiting";
      hasSplitExpenses: boolean;
      missing: MissingMemberRow[];
    }
  | { organizerId: string; month: string; status: "no-split"; hasSplitExpenses: boolean };

/** U4: one month of an organizer the caller left (contract 11, app.my_left_month_splits). */
export type MyLeftMonthSplitRow =
  | {
      organizerId: string;
      month: string;
      status: "frozen";
      proportionBasisPoints: number;
      shareCents: number;
    }
  | { organizerId: string; month: string; status: "not-frozen" };

/** U4: an answer of app.my_month_splits or app.my_left_month_splits outside the format. */
export class UnexpectedMySplitAnswerError extends Error {
  override readonly name = "UnexpectedMySplitAnswerError";
  constructor() {
    super("app.my_month_splits or app.my_left_month_splits answered an unexpected shape");
  }
}

const monthText = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const basisPoints = z.number().int().min(0).max(10_000);
// bigint arrives as text; the conversion refuses anything outside the safe integer range.
const bigintCents = z
  .union([z.string().regex(/^\d+$/), z.number().int().nonnegative()])
  .transform((value, ctx) => {
    const parsed = centsFromDb(value);
    if (!parsed.ok) {
      ctx.addIssue({ code: "custom", message: "overflow" });
      return z.NEVER;
    }
    return parsed.cents;
  });

const missingMember = z.strictObject({
  label: z.string(),
  reason: z.enum(["no-income", "no-consent"]),
  isCaller: z.boolean(),
});

const myMonthSplitRow = z.discriminatedUnion("status", [
  z.strictObject({
    organizer_id: z.uuid(),
    month: monthText,
    status: z.enum(["complete", "frozen"]),
    proportion_basis_points: basisPoints,
    share_cents: bigintCents,
    has_split_expenses: z.boolean(),
    missing: z.array(z.never()),
  }),
  z.strictObject({
    organizer_id: z.uuid(),
    month: monthText,
    status: z.literal("waiting"),
    proportion_basis_points: z.null(),
    share_cents: z.null(),
    has_split_expenses: z.boolean(),
    missing: z.array(missingMember).min(1),
  }),
  z.strictObject({
    organizer_id: z.uuid(),
    month: monthText,
    status: z.literal("no-split"),
    proportion_basis_points: z.null(),
    share_cents: z.null(),
    has_split_expenses: z.boolean(),
    missing: z.array(z.never()),
  }),
]);

const myLeftMonthSplitRow = z.discriminatedUnion("status", [
  z.strictObject({
    organizer_id: z.uuid(),
    month: monthText,
    status: z.literal("frozen"),
    proportion_basis_points: basisPoints,
    share_cents: bigintCents,
  }),
  z.strictObject({
    organizer_id: z.uuid(),
    month: monthText,
    status: z.literal("not-frozen"),
    proportion_basis_points: z.null(),
    share_cents: z.null(),
  }),
]);

/** Parses one row of app.my_month_splits; exported for the tests of the boundary. */
export function parseMyMonthSplitRow(row: unknown): MyMonthSplitRow {
  const value = row as Record<string, unknown> | null;
  const missing =
    value && typeof value.missing === "string" ? safeJson(value.missing) : value?.missing;
  const parsed = myMonthSplitRow.safeParse(value ? { ...value, missing } : value);
  if (!parsed.success) throw new UnexpectedMySplitAnswerError();
  const r = parsed.data;
  const base = {
    organizerId: r.organizer_id,
    month: r.month,
    hasSplitExpenses: r.has_split_expenses,
  };
  if (r.status === "waiting") return { ...base, status: "waiting", missing: r.missing };
  if (r.status === "no-split") return { ...base, status: "no-split" };
  return {
    ...base,
    status: r.status,
    proportionBasisPoints: r.proportion_basis_points,
    shareCents: r.share_cents,
  };
}

/** Parses one row of app.my_left_month_splits; exported for the tests of the boundary. */
export function parseMyLeftMonthSplitRow(row: unknown): MyLeftMonthSplitRow {
  const parsed = myLeftMonthSplitRow.safeParse(row);
  if (!parsed.success) throw new UnexpectedMySplitAnswerError();
  const r = parsed.data;
  if (r.status === "not-frozen") {
    return { organizerId: r.organizer_id, month: r.month, status: "not-frozen" };
  }
  return {
    organizerId: r.organizer_id,
    month: r.month,
    status: "frozen",
    proportionBasisPoints: r.proportion_basis_points,
    shareCents: r.share_cents,
  };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** One split an adjustment of the month changes, or not when frozen (BR3.5, BR5.3). */
export interface SplitTarget {
  organizerId: string;
  organizerName: string;
  frozen: boolean;
}

const splitTarget = z.object({
  organizer_id: z.uuid(),
  organizer_name: z.string(),
  frozen: z.boolean(),
});

export function createSplitRepository(tx: PersonTx): SplitRepository {
  return {
    async monthSplit(organizerId, month) {
      const rows = await tx.execute<{ split: unknown }>(
        sql`select app.month_split(${organizerId}::uuid, ${month}) as split`,
      );
      return parseMonthSplit(rows[0]?.split);
    },

    async findFrozen(organizerId, month) {
      const rows = await tx
        .select({
          reason: splitSnapshot.reason,
          reasonMembershipId: splitSnapshot.reasonMembershipId,
        })
        .from(splitSnapshot)
        .where(and(eq(splitSnapshot.organizerId, organizerId), eq(splitSnapshot.month, month)))
        .limit(1);
      return rows[0] ?? null;
    },

    async freezeOnExit(membershipId, reason) {
      const rows = await tx.execute<{ frozen: number }>(
        sql`select app.freeze_split_on_exit(${membershipId}::uuid, ${reason}) as frozen`,
      );
      return Number(rows[0]?.frozen ?? 0);
    },

    async withdrawConsent(organizerId) {
      const rows = await tx.execute<{ frozen: number }>(
        sql`select app.withdraw_income_consent(${organizerId}::uuid) as frozen`,
      );
      return Number(rows[0]?.frozen ?? 0);
    },

    async deleteOrganizerIncomeSplit(organizerId) {
      await tx.execute(sql`select app.delete_organizer_income_split(${organizerId}::uuid)`);
    },

    async monthTargets(month) {
      const rows = await tx.execute<Record<string, unknown>>(
        sql`select organizer_id, organizer_name, frozen
            from app.my_month_split_targets(${`${month}-01`}::date)`,
      );
      return rows.map((row) => {
        const parsed = splitTarget.safeParse(row);
        if (!parsed.success) throw new UnexpectedSplitAnswerError();
        return {
          organizerId: parsed.data.organizer_id,
          organizerName: parsed.data.organizer_name,
          frozen: parsed.data.frozen,
        };
      });
    },

    async myMonthSplits(from, to) {
      const rows = await tx.execute<Record<string, unknown>>(
        sql`select organizer_id, month, status, proportion_basis_points,
                   share_cents::text as share_cents, has_split_expenses, missing
            from app.my_month_splits(${from}, ${to})`,
      );
      return rows.map(parseMyMonthSplitRow);
    },

    async myLeftMonthSplits(from, to) {
      const rows = await tx.execute<Record<string, unknown>>(
        sql`select organizer_id, month, status, proportion_basis_points,
                   share_cents::text as share_cents
            from app.my_left_month_splits(${from}, ${to})`,
      );
      return rows.map(parseMyLeftMonthSplitRow);
    },
  };
}
