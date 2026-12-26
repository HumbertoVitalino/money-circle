// SplitPanel (R8 of intent 261206 U1, F7; interaction-spec "Divisão"): the month's split in the
// states of BR2.3, in this order: frozen (the stored shares and why, BR2.6), waiting (who is
// missing the profile income or the consent, and "Os gastos continuam sendo registrados."), no
// split (proportions and "Nenhuma despesa dividida neste mês.") and computed (one row per member
// with avatar, name, income "informada" or its value, proportion and share: "Rafa 60% R$ 600,00",
// AC1.2.1). The state and "falta a renda" / "falta o consentimento" are text, never only an icon
// or a color. Another member's income shows only when she chose to show it (BR2.5): the server
// never sends a hidden one. Intent 261214, U4 (FR6.1, FR6.2): a card with its title as an h2; the
// shares stay in the colour of the text. Intent 261220 (FR6.3): while it waits, the panel also says how
// the bill is going to be divided, with the example every other screen shows.
import type { MissingReason } from "@/income-split/domain/month-split";
import { formatProportion, NO_SPLIT_TEXT } from "@/income-split/domain/month-split";
import { formatBRL } from "@/shared-kernel/format-brl";
import { SplitExplanation } from "@/ui-kit/SplitExplanation/SplitExplanation";

export interface SplitPanelMember {
  membershipId: string;
  label: string;
  isMe: boolean;
  /** Ready: income above zero in the month and the consent (BR2.2). */
  ready: boolean;
  missingReason: MissingReason | null;
  /** The month income, only the caller's own or one its owner chose to show. */
  incomeCents: number | null;
  proportionBasisPoints: number | null;
  shareCents: number | null;
}

export interface SplitPanelProps {
  status: "frozen" | "missing" | "no-split" | "complete";
  splitTotalCents: number;
  members: SplitPanelMember[];
  missingText: string | null;
  /** "Os gastos continuam sendo registrados.", only while waiting (AC1.2.3). */
  keepRecordingText?: string | null;
  frozenText: string | null;
}

const MISSING_TEXT: Record<MissingReason, string> = {
  "no-income": "falta a renda",
  "no-consent": "falta o consentimento",
};

function initials(label: string): string {
  const letters = label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "");
  return letters.join("") || "?";
}

function incomeText(member: SplitPanelMember): string {
  if (!member.ready) return MISSING_TEXT[member.missingReason ?? "no-income"];
  return member.incomeCents !== null
    ? `Renda: ${formatBRL(member.incomeCents)}`
    : "Renda: informada";
}

function MemberRow({
  member,
  status,
}: {
  member: SplitPanelMember;
  status: SplitPanelProps["status"];
}) {
  const showIncome = status !== "frozen";
  const showProportion = status !== "missing" && member.proportionBasisPoints !== null;
  const showShare = (status === "complete" || status === "frozen") && member.shareCents !== null;
  return (
    <li
      className="flex items-center gap-3 py-3"
      data-testid="split-member"
      data-member={member.isMe ? "me" : "other"}
    >
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted type-label text-foreground"
      >
        {initials(member.label)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-bold" data-testid="split-member-name">
          {member.label}
          {member.isMe ? " (você)" : ""}
        </p>
        {showIncome ? (
          <p className="type-caption text-muted-foreground" data-testid="split-member-income">
            {incomeText(member)}
          </p>
        ) : null}
      </div>
      <div className="text-right">
        {showProportion ? (
          <p
            className="type-caption text-muted-foreground tabular-nums"
            data-testid="split-member-proportion"
          >
            {formatProportion(member.proportionBasisPoints!)}
          </p>
        ) : null}
        {showShare ? (
          <p
            className={`font-bold whitespace-nowrap tabular-nums ${member.isMe ? "text-xl" : "text-base"}`}
            data-testid="split-member-share"
          >
            {formatBRL(member.shareCents!)}
          </p>
        ) : null}
      </div>
    </li>
  );
}

export function SplitPanel({
  status,
  splitTotalCents,
  members,
  missingText,
  keepRecordingText = null,
  frozenText,
}: SplitPanelProps) {
  return (
    <section
      aria-labelledby="split-panel-title"
      data-testid="split-panel"
      data-status={status}
      className="mt-4 rounded-card bg-card p-4"
    >
      <h2 id="split-panel-title" className="type-section">
        Divisão das despesas
      </h2>
      <p className="pt-1 type-caption text-muted-foreground tabular-nums" data-testid="split-total">
        Total dividido: {formatBRL(splitTotalCents)}
      </p>
      {status === "frozen" && frozenText ? (
        <p role="note" className="pt-3 type-body" data-testid="split-frozen">
          {frozenText}
        </p>
      ) : null}
      {status === "missing" && missingText ? (
        <p role="status" className="pt-3 type-body" data-testid="split-missing">
          {missingText}
        </p>
      ) : null}
      {status === "missing" && keepRecordingText ? (
        <p className="pt-1 type-caption text-muted-foreground" data-testid="split-keep-recording">
          {keepRecordingText}
        </p>
      ) : null}
      {status === "missing" ? <SplitExplanation className="pt-3" /> : null}
      {status === "no-split" ? (
        <p role="status" className="pt-3 type-body" data-testid="split-no-split">
          {NO_SPLIT_TEXT}
        </p>
      ) : null}
      <ul className="mt-2 divide-y divide-border" data-testid="split-members">
        {members.map((member) => (
          <MemberRow key={member.membershipId} member={member} status={status} />
        ))}
      </ul>
    </section>
  );
}
