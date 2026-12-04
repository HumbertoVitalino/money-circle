// IncomeSplit application: the Divisão tab (T8, F2) and the pending-income band (F4). One person
// transaction: the Ledger ensures the month (U4), the caller reads her own income and preference,
// and app.month_split answers the split (NFR1.21). The members of a month not frozen are today's
// active members (BR20.2); the state follows BR20.10. The income of another member appears only
// when she chose to show it; the hidden one never reaches this layer (BR20.12, ADR-005).
import {
  DEFAULT_VISIBILITY,
  type IncomeVisibility,
  previousMonth,
  showsDeductionWarning,
  suggestIncome,
} from "@/income-split/domain/income";
import {
  EX_MEMBER_LABEL,
  type FreezeReason,
  frozenIncomeText,
  frozenText,
  missingText,
  type MonthSplitStatus,
  pastMonthWarning,
  pendingBannerText,
} from "@/income-split/domain/month-split";
import type { MonthSplitAnswer } from "@/income-split/infrastructure/split-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isMonthRef, monthOf } from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";
import { type IncomeSplitDeps, requireSplit, type SplitScope } from "./deps";

export interface SplitMemberView {
  membershipId: string;
  /** The display name, or "ex-membro" in a frozen month (BR11.6). */
  label: string;
  isMe: boolean;
  reported: boolean;
  /** The caller's own income, or another member's only when she chose to show it. */
  amountCents: number | null;
  proportionBasisPoints: number | null;
  shareCents: number | null;
}

export interface SplitView {
  organizerId: string;
  month: string;
  currentMonth: string;
  status: MonthSplitStatus;
  splitTotalCents: number;
  activeMemberCount: number;
  members: SplitMemberView[];
  /** BR20.10: "Falta a renda de dezembro de Ana", only while someone is missing. */
  missingText: string | null;
  /** BR20.9: "Divisão guardada quando um membro saiu", only in a frozen month. */
  frozenText: string | null;
  me: {
    membershipId: string;
    incomeCents: number | null;
    /** BR20.4: the value the dialog opens with. */
    suggestedCents: number | null;
    suggested: boolean;
    visibility: IncomeVisibility;
    hasConsent: boolean;
    /** BR20.5: the warning of exactly 2 members. */
    deductionWarning: boolean;
    /** BR20.11: "As cotas de outubro vão mudar", before saving a change. */
    changeWarning: string | null;
    /** BR20.11: why the income of a frozen month no longer changes. */
    frozenReason: string | null;
  };
}

function frozenLabelOf(answer: MonthSplitAnswer, labels: Map<string, string>): string {
  return labels.get(answer.frozen?.reasonMembershipId ?? "") ?? EX_MEMBER_LABEL;
}

async function labelsOf(
  deps: IncomeSplitDeps,
  organizerId: string,
  scope: SplitScope,
  answer: MonthSplitAnswer,
): Promise<Map<string, string>> {
  const labels = new Map(scope.members.map((m) => [m.membershipId, m.displayName]));
  const unknown = [
    ...answer.members.map((m) => m.membershipId),
    ...(answer.frozen ? [answer.frozen.reasonMembershipId] : []),
  ].filter((id) => !labels.has(id));
  if (unknown.length > 0) {
    const found = await deps.organizers.getMembershipLabels(organizerId, unknown);
    for (const l of found.ok ? found.value : []) labels.set(l.membershipId, l.label);
  }
  return labels;
}

function memberViews(
  answer: MonthSplitAnswer,
  labels: Map<string, string>,
  me: { membershipId: string; incomeCents: number | null },
): SplitMemberView[] {
  return answer.members.map((m) => {
    const isMe = m.membershipId === me.membershipId;
    return {
      membershipId: m.membershipId,
      label: labels.get(m.membershipId) ?? EX_MEMBER_LABEL,
      isMe,
      reported: m.reported,
      amountCents: isMe && answer.status !== "frozen" ? me.incomeCents : m.amountCents,
      proportionBasisPoints: m.proportionBasisPoints,
      shareCents: m.shareCents,
    };
  });
}

/** F2, BR20.2, BR20.8–BR20.11: the Divisão of a month up to the current one. */
export async function loadSplitMonth(
  input: { organizerId: string; month: unknown },
  deps: IncomeSplitDeps,
): Promise<Result<SplitView>> {
  const scope = await requireSplit(deps, input.organizerId);
  if (!scope.ok) return scope;
  const currentMonth = monthOf((deps.now ?? (() => new Date()))());
  if (!isMonthRef(input.month)) return validation("month", "month.invalid");
  if (input.month > currentMonth) return validation("month", "income.futureMonth");
  const month = input.month;
  const ensured = await deps.ledger.ensureMonth(input.organizerId, month);
  if (!ensured.ok) return ensured;

  const myId = scope.value.membership.membershipId;
  const own = await deps.incomes.findOwn(myId, [previousMonth(month), month]);
  const settings = await deps.settings.findOwn(myId);
  const answer = await deps.split.monthSplit(input.organizerId, month);
  const labels = await labelsOf(deps, input.organizerId, scope.value, answer);

  const incomeCents = own.find((i) => i.month === month)?.amountCents ?? null;
  const previous = own.find((i) => i.month === previousMonth(month))?.amountCents ?? null;
  const suggestion = suggestIncome({ current: incomeCents, previous });
  const reason: FreezeReason | null = answer.frozen?.reason ?? null;
  const who = frozenLabelOf(answer, labels);
  const missing = answer.members.filter((m) => !m.reported).map((m) => labels.get(m.membershipId));

  return ok({
    organizerId: input.organizerId,
    month,
    currentMonth,
    status: answer.status,
    splitTotalCents: answer.splitTotalCents,
    activeMemberCount: scope.value.members.length,
    members: memberViews(answer, labels, { membershipId: myId, incomeCents }),
    missingText:
      answer.status === "missing"
        ? missingText(
            month,
            missing.filter((n): n is string => n !== undefined),
          )
        : null,
    frozenText: reason ? frozenText(reason, who) : null,
    me: {
      membershipId: myId,
      incomeCents,
      suggestedCents: suggestion.amountCents,
      suggested: suggestion.suggested,
      visibility: settings?.visibility ?? DEFAULT_VISIBILITY,
      hasConsent: settings !== null,
      deductionWarning: showsDeductionWarning(scope.value.members.length),
      changeWarning: pastMonthWarning({
        month,
        currentMonth,
        status: answer.status,
        changing: incomeCents !== null,
      }),
      frozenReason: reason ? frozenIncomeText(reason, who) : null,
    },
  });
}

/**
 * F4, BR20.10, AC5.2.2: "Ana ainda não informou a renda de dezembro", for the current month,
 * shown to every member inside the organizer. Null when nobody is missing, in Pessoal and in a
 * shared organizer with 1 member. Never an income value.
 */
export async function loadPendingIncome(
  input: { organizerId: string },
  deps: IncomeSplitDeps,
): Promise<Result<string | null>> {
  const scope = await requireSplit(deps, input.organizerId);
  if (!scope.ok) return scope.error.code === "FORBIDDEN" ? ok(null) : scope;
  const month = monthOf((deps.now ?? (() => new Date()))());
  const answer = await deps.split.monthSplit(input.organizerId, month);
  if (answer.status !== "missing") return ok(null);
  const names = new Map(scope.value.members.map((m) => [m.membershipId, m.displayName]));
  const missing = answer.members
    .filter((m) => !m.reported)
    .map((m) => names.get(m.membershipId))
    .filter((n): n is string => n !== undefined);
  return ok(missing.length > 0 ? pendingBannerText(month, missing) : null);
}
