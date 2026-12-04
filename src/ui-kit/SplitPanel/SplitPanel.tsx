// SplitPanel (T8, F2, interaction-spec "Divisão"): the month's split in the four states of
// BR20.10, in this order: frozen (the stored shares and why, BR20.9), missing (who is missing and
// no share), no split (proportions and "Nenhuma despesa dividida neste mês.") and complete (one
// row per member with avatar, name, income "informada" or its value, proportion and share). The
// state and "informada" / "falta" are text, never only an icon or a color (NFR8.6). Another
// member's income shows only when she chose to show it (BR20.12).
import { formatProportion, NO_SPLIT_TEXT } from "@/income-split/domain/month-split";
import { formatBRL } from "@/shared-kernel/format-brl";

export interface SplitPanelMember {
  membershipId: string;
  label: string;
  isMe: boolean;
  reported: boolean;
  amountCents: number | null;
  proportionBasisPoints: number | null;
  shareCents: number | null;
}

export interface SplitPanelProps {
  status: "frozen" | "missing" | "no-split" | "complete";
  splitTotalCents: number;
  members: SplitPanelMember[];
  missingText: string | null;
  frozenText: string | null;
}

function initials(label: string): string {
  const letters = label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "");
  return letters.join("") || "?";
}

function incomeText(member: SplitPanelMember): string {
  if (!member.reported) return "falta";
  return member.amountCents !== null ? formatBRL(member.amountCents) : "informada";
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
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-[13px] font-semibold text-accent-foreground"
      >
        {initials(member.label)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium" data-testid="split-member-name">
          {member.label}
          {member.isMe ? " (você)" : ""}
        </p>
        {showIncome ? (
          <p className="text-[13px] text-muted-foreground" data-testid="split-member-income">
            Renda: {incomeText(member)}
          </p>
        ) : null}
      </div>
      <div className="text-right">
        {showProportion ? (
          <p
            className="text-[13px] tabular-nums text-muted-foreground"
            data-testid="split-member-proportion"
          >
            {formatProportion(member.proportionBasisPoints!)}
          </p>
        ) : null}
        {showShare ? (
          <p
            className={`font-semibold whitespace-nowrap tabular-nums ${member.isMe ? "text-[22px] leading-[28px]" : "text-base"}`}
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
  frozenText,
}: SplitPanelProps) {
  return (
    <section
      aria-labelledby="split-panel-title"
      data-testid="split-panel"
      data-status={status}
      className="mt-6 rounded-lg bg-card p-4 shadow-card"
    >
      <h3 id="split-panel-title" className="text-base font-semibold">
        Divisão das despesas
      </h3>
      <p className="pt-1 text-[13px] text-muted-foreground" data-testid="split-total">
        Total dividido: {formatBRL(splitTotalCents)}
      </p>
      {status === "frozen" && frozenText ? (
        <p role="note" className="pt-3 text-[15px] font-medium" data-testid="split-frozen">
          {frozenText}
        </p>
      ) : null}
      {status === "missing" && missingText ? (
        <p role="status" className="pt-3 text-[15px] font-medium" data-testid="split-missing">
          {missingText}
        </p>
      ) : null}
      {status === "no-split" ? (
        <p role="status" className="pt-3 text-[15px]" data-testid="split-no-split">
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
