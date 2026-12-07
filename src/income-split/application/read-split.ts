// IncomeSplit application: the Divisão tab (R8, F7 of intent 261206 U1). One person transaction:
// the Ledger ensures the month, the caller reads her own profile income (PersonalIncome) and
// preference, and app.month_split answers the split (contract 11). The members of a month not
// frozen are today's active members; the state follows BR2.3 (frozen, waiting, no split,
// complete). The income of another member appears only when she chose to show it, and only its
// month total; the hidden one never reaches this layer (BR2.5, ADR-016).
import {
  DEFAULT_VISIBILITY,
  type IncomeVisibility,
  showsDeductionWarning,
} from "@/income-split/domain/income";
import {
  EX_MEMBER_LABEL,
  type FreezeReason,
  frozenIncomeText,
  frozenText,
  KEEP_RECORDING_TEXT,
  type MissingReason,
  missingText,
  type MonthSplitStatus,
  noProfileIncomeText,
} from "@/income-split/domain/month-split";
import type {
  MonthSplitAnswer,
  SplitRepository,
  SplitTarget,
} from "@/income-split/infrastructure/split-repository";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { isMonthRef, monthOf } from "@/shared-kernel/month-ref";
import { ok, validation } from "@/shared-kernel/result";
import { type IncomeSplitDeps, requireSplit, type SplitScope } from "./deps";

/** The first month R4 opens (BR5.1 of U2), the first start month of a source. */
const FIRST_MONTH = "2000-01";

/**
 * U2 (BR3.5, BR5.3): the Divisões that an adjustment of the caller's income in `month` changes,
 * and the ones where that month is frozen and does not change, for the notices of R4. One call to
 * app.my_month_split_targets (NFR1.17); never an income, a proportion or another member.
 */
export async function affectedSplits(
  month: unknown,
  deps: { split: Pick<SplitRepository, "monthTargets">; now?: () => Date },
): Promise<Result<SplitTarget[]>> {
  const currentMonth = monthOf((deps.now ?? (() => new Date()))());
  if (!isMonthRef(month) || month < FIRST_MONTH) return validation("month", "month.invalid");
  if (month > currentMonth) return validation("month", "income.futureMonth");
  return ok(await deps.split.monthTargets(month));
}

export interface SplitMemberView {
  membershipId: string;
  /** The display name, or "ex-membro" in a frozen month (BR11.6). */
  label: string;
  isMe: boolean;
  /** Ready: income above zero in the month and the consent (BR2.2). */
  ready: boolean;
  /** What a member who is not ready is missing (BR2.2). */
  missingReason: MissingReason | null;
  /** The caller's own month income, or another member's only when she chose to show it. */
  incomeCents: number | null;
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
  /** BR2.3, AC1.2.2: "Falta a renda de Ana em dezembro e o consentimento de Beto.". */
  missingText: string | null;
  /** BR2.3: "Os gastos continuam sendo registrados.", only while waiting. */
  keepRecordingText: string | null;
  /** "Divisão guardada quando um membro saiu", only in a frozen month. */
  frozenText: string | null;
  me: {
    membershipId: string;
    /** The caller's profile income in the month; 0 without a source in force. */
    incomeCents: number;
    visibility: IncomeVisibility;
    hasConsent: boolean;
    /** F8: the warning of exactly 2 members. */
    deductionWarning: boolean;
    /** F6: "Você ainda não tem renda no perfil para dezembro", without a source in force. */
    noIncomeText: string | null;
    /** BR2.6: why a frozen month no longer changes. */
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
  me: { membershipId: string; incomeCents: number },
): SplitMemberView[] {
  return answer.members.map((m) => {
    const isMe = m.membershipId === me.membershipId;
    return {
      membershipId: m.membershipId,
      label: labels.get(m.membershipId) ?? EX_MEMBER_LABEL,
      isMe,
      ready: m.reported,
      missingReason: m.missingReason,
      incomeCents: isMe && answer.status !== "frozen" ? me.incomeCents : m.incomeCents,
      proportionBasisPoints: m.proportionBasisPoints,
      shareCents: m.shareCents,
    };
  });
}

/** F7, BR2.1–BR2.5: the Divisão of a month up to the current one. */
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
  const own = await deps.income.getMonthIncome(month);
  if (!own.ok) return own;
  const settings = await deps.settings.findOwn(myId);
  const answer = await deps.split.monthSplit(input.organizerId, month);
  const labels = await labelsOf(deps, input.organizerId, scope.value, answer);

  const incomeCents = own.value.splitIncomeCents;
  const reason: FreezeReason | null = answer.frozen?.reason ?? null;
  const who = frozenLabelOf(answer, labels);
  const missing = answer.members.flatMap((m) => {
    const name = labels.get(m.membershipId);
    return !m.reported && m.missingReason && name ? [{ name, reason: m.missingReason }] : [];
  });
  const waiting = answer.status === "missing";

  return ok({
    organizerId: input.organizerId,
    month,
    currentMonth,
    status: answer.status,
    splitTotalCents: answer.splitTotalCents,
    activeMemberCount: scope.value.members.length,
    members: memberViews(answer, labels, { membershipId: myId, incomeCents }),
    missingText: waiting && missing.length > 0 ? missingText(month, missing) : null,
    keepRecordingText: waiting ? KEEP_RECORDING_TEXT : null,
    frozenText: reason ? frozenText(reason, who) : null,
    me: {
      membershipId: myId,
      incomeCents,
      visibility: settings?.visibility ?? DEFAULT_VISIBILITY,
      hasConsent: settings !== null,
      deductionWarning: showsDeductionWarning(scope.value.members.length),
      // U2 (BR3.6): only without a source in force; a source adjusted to zero is income zero.
      noIncomeText: own.value.sources.length > 0 ? null : noProfileIncomeText(month),
      frozenReason: reason ? frozenIncomeText(reason, who) : null,
    },
  });
}
