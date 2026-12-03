// IncomeSplit domain: the state of a month's split and its texts (BR20.9–BR20.11). The state is
// the first one that applies, in a fixed order (BR20.10): frozen, missing, no split, complete.
// The texts never carry an income value (BR20.12).
import { type MonthRef } from "@/shared-kernel/month-ref";

export type MonthSplitStatus = "frozen" | "missing" | "no-split" | "complete";

/** Why a month was frozen (entities.md, SplitSnapshot.reason). */
export type FreezeReason = "left" | "removed" | "account-deleted" | "consent-withdrawn";

/** The label `OrganizersPortV1.getMembershipLabels` gives an ended membership (BR11.6). */
export const EX_MEMBER_LABEL = "ex-membro";

/** BR20.10: the first state that applies, in this order. */
export function monthSplitStatus(input: {
  frozen: boolean;
  missingCount: number;
  splitTotalCents: number;
}): MonthSplitStatus {
  if (input.frozen) return "frozen";
  if (input.missingCount > 0) return "missing";
  if (input.splitTotalCents === 0) return "no-split";
  return "complete";
}

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

/** "2026-12" → "dezembro". */
export function monthName(month: MonthRef): string {
  return MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? "";
}

/** "Ana", "Ana e Beto", "Ana, Beto e Caio". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} e ${names.at(-1)}`;
}

/** BR20.10, AC5.5.1: "Falta a renda de dezembro de Ana" (every name missing). */
export function missingText(month: MonthRef, names: readonly string[]): string {
  return `Falta a renda de ${monthName(month)} de ${joinNames(names)}`;
}

/** BR20.10, AC5.2.2: the band inside the organizer for the current month. */
export function pendingBannerText(month: MonthRef, names: readonly string[]): string {
  const verb = names.length > 1 ? "ainda não informaram" : "ainda não informou";
  return `${joinNames(names)} ${verb} a renda de ${monthName(month)}`;
}

export const NO_SPLIT_TEXT = "Nenhuma despesa dividida neste mês.";

/** An ex-member is shown without a name (functional-spec, "Suposições"). */
function who(label: string): string {
  return label === EX_MEMBER_LABEL ? "um membro" : label;
}

/** What happened, for the texts of BR20.9 and BR20.11. */
function event(reason: FreezeReason, label: string): string {
  switch (reason) {
    case "left":
      return `${who(label)} saiu`;
    case "removed":
      return `${who(label)} foi removido`;
    case "account-deleted":
      return `${who(label)} excluiu a conta`;
    case "consent-withdrawn":
      return `${who(label)} parou de usar a renda`;
  }
}

/** BR20.9: "Divisão guardada quando um membro saiu" (or the other reasons). */
export function frozenText(reason: FreezeReason, label: string): string {
  return `Divisão guardada quando ${event(reason, label)}`;
}

/** BR20.11: why the income of a frozen month can no longer change. */
export function frozenIncomeText(reason: FreezeReason, label: string): string {
  return `Esta divisão foi guardada quando ${event(reason, label)} e não muda mais`;
}

/**
 * BR20.11, AC5.6.1: changing the income of a month before the current one whose split was
 * already computed warns first, with "As cotas de outubro vão mudar".
 */
export function pastMonthWarning(input: {
  month: MonthRef;
  currentMonth: MonthRef;
  status: MonthSplitStatus;
  changing: boolean;
}): string | null {
  const computed = input.status === "complete" || input.status === "no-split";
  if (!input.changing || input.month >= input.currentMonth || !computed) return null;
  return `As cotas de ${monthName(input.month)} vão mudar`;
}

/** BR20.8: the proportion with one decimal place: 6000 → "60,0%". Integer arithmetic only. */
export function formatProportion(basisPoints: number): string {
  const tenths = Math.floor(basisPoints / 10) + (basisPoints % 10 >= 5 ? 1 : 0);
  return `${Math.floor(tenths / 10)},${tenths % 10}%`;
}
