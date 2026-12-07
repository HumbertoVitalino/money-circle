// IncomeSplit domain: the state of a month's split and its texts (BR2.2, BR2.3 of intent 261206,
// U1). The state is the first one that applies, in a fixed order: frozen, missing ("esperando"),
// no split, complete. A member is ready with a source in force in the month, from her profile, and
// the consent in the organizer (U2, BR3.6: income zero included, with 0%); the split waits while
// someone is not ready or the incomes add up to zero. The texts never carry an income value (BR2.5).
import { type MonthRef } from "@/shared-kernel/month-ref";

export type MonthSplitStatus = "frozen" | "missing" | "no-split" | "complete";

/** BR2.2: what a member who is not ready is missing (contract 11). */
export type MissingReason = "no-income" | "no-consent";

/** Why a month was frozen (entities.md, SplitSnapshot.reason). */
export type FreezeReason = "left" | "removed" | "account-deleted" | "consent-withdrawn";

/** The label `OrganizersPortV1.getMembershipLabels` gives an ended membership (BR11.6). */
export const EX_MEMBER_LABEL = "ex-membro";

/**
 * BR2.2 of U1 with BR3.6 of U2: ready, or what is missing — the income first, since it is what the
 * person does first. A member is ready with a source in force in the month (even when every
 * source is adjusted to zero) and the consent; without a source in force she is missing the
 * income, and with one but without the consent she is missing the consent (even at income zero).
 */
export function missingReasonOf(input: {
  hasSource: boolean;
  hasConsent: boolean;
}): MissingReason | null {
  if (!input.hasSource) return "no-income";
  return input.hasConsent ? null : "no-consent";
}

/**
 * BR3.6 (U2, D-01): the readiness of every member of a month, in the input order. Each one has the
 * reason of `missingReasonOf`; when everyone is ready but the incomes add up to zero, the split
 * waits and every member is missing the income. `ready` is true only when the proportions can be
 * calculated: everyone ready and the sum above zero (then a member at zero gets 0%).
 */
export function monthReadiness(
  members: readonly { hasSource: boolean; hasConsent: boolean; incomeCents: number }[],
): { reasons: (MissingReason | null)[]; ready: boolean } {
  const reasons = members.map((m) => missingReasonOf(m));
  const everyoneReady = reasons.every((reason) => reason === null);
  let sum = 0;
  for (const member of members) sum += member.incomeCents;
  if (everyoneReady && sum === 0) {
    return { reasons: members.map(() => "no-income"), ready: false };
  }
  return { reasons, ready: everyoneReady };
}

/** BR2.3: the first state that applies, in this order. */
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

/** AC1.2.2, AC1.2.3: "a renda de Ana em dezembro" or "o consentimento de Ana". */
export function missingItemText(name: string, reason: MissingReason, month: MonthRef): string {
  return reason === "no-income"
    ? `a renda de ${name} em ${monthName(month)}`
    : `o consentimento de ${name}`;
}

/** BR2.3, AC1.2.2: "Falta a renda de Ana em dezembro e o consentimento de Beto." */
export function missingText(
  month: MonthRef,
  missing: readonly { name: string; reason: MissingReason }[],
): string {
  return `Falta ${joinNames(missing.map((m) => missingItemText(m.name, m.reason, month)))}.`;
}

/** BR2.3: recording expenses never depends on the state of the Divisão. */
export const KEEP_RECORDING_TEXT = "Os gastos continuam sendo registrados.";

/** F6: the caller without a source in force in the month. */
export function noProfileIncomeText(month: MonthRef): string {
  return `Você ainda não tem renda no perfil para ${monthName(month)}`;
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

/** BR2.6: a frozen month does not change when the profile income changes. */
export function frozenIncomeText(reason: FreezeReason, label: string): string {
  return `Esta divisão foi guardada quando ${event(reason, label)} e não muda mais`;
}

/** BR2.4: the proportion with one decimal place: 6000 → "60,0%". Integer arithmetic only. */
export function formatProportion(basisPoints: number): string {
  const tenths = Math.floor(basisPoints / 10) + (basisPoints % 10 >= 5 ? 1 : 0);
  return `${Math.floor(tenths / 10)},${tenths % 10}%`;
}
