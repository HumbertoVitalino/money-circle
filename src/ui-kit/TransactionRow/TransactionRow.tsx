// One line of the month list (BR4.11, TransactionRow of the design system): category icon,
// the description or the category name, metadata and the amount with an explicit sign (− U+2212,
// never red). Since intent 261206 (U1: BR4.1) every line is an expense: an organizer holds no
// income. The author is shown only in shared organizers. U4: the marks "recorrente" and "n/N" in
// the metadata (BR14.8), the description as the main text with the category in the metadata
// (interaction-spec), and the whole line as a link to the edit screen. Intent 261206, U4 (BR5.4,
// interaction-spec "Componentes que mudam pouco"): in the panel and in R6 the line also names the
// organizer, the marks of "de quem é" are text ("Dividida, minha parte", "aguardando sua
// confirmação", "recusado por Ana"), and the amount is what counts for the person: an expense
// that does not count for her shows its value without the minus sign (`counts: false`).
import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatBRL, formatSignedBRL } from "@/shared-kernel/format-brl";
import { CategoryIcon } from "./category-icon";

export interface TransactionRowProps {
  categoryName: string;
  amountCents: number;
  /** Date label of the group ("Hoje", "Ontem", "dd/mm"), used for the screen reader text. */
  dateLabel: string;
  /** Only in shared organizers. */
  author?: string | null;
  marks?: string[];
  testId?: string;
  /** U4: the main text when present; the category goes to the metadata. */
  description?: string | null;
  /** U4: the edit screen of the transaction (T6). */
  href?: string;
  /** Intent 261206, U4 (BR5.4): the organizer, in the panel and in R6. */
  organizerName?: string | null;
  /** Intent 261206, U4 (BR5.4): false when the amount does not count for her (no minus sign). */
  counts?: boolean;
  /**
   * Intent 261206, U7 (BR2.5): the "Pago com" mark, as text: "VR" or "VA" for the author, "VR/VA"
   * for the other members. An expense paid with a benefit never counts (no minus sign, BR2.3).
   */
  paidWith?: PaidWithMark | null;
}

/** Intent 261206, U7 (BR2.5): the text of the "Pago com" mark. */
export type PaidWithMark = "VR" | "VA" | "VR/VA";

/**
 * BR2.5: the mark of a read "Pago com": the author's kind, "VR/VA" for another member's ("other"),
 * nothing when the expense was not paid with a benefit.
 */
export function paidWithMark(
  value: { kind: "vr" | "va" } | "other" | null | undefined,
): PaidWithMark | null {
  if (!value) return null;
  if (value === "other") return "VR/VA";
  return value.kind === "vr" ? "VR" : "VA";
}

/** The marks of a month line (BR5.4), as text; null for a personal expense. */
export type ExpenseMark =
  | "personal"
  | "split"
  | "mine"
  | "someone-else"
  | "pending-mine"
  | "pending-other"
  | "refused-mine"
  | "refused-other"
  | "split-waiting"
  | "left-organizer";

/** BR5.4, BR6.4: the text of a mark, never only a color. `owner` is the named member. */
export function expenseMarkText(mark: ExpenseMark, owner: string | null): string | null {
  switch (mark) {
    case "personal":
      return null;
    case "split":
      return "Dividida, minha parte";
    case "mine":
      return "Só minha";
    case "someone-else":
      return owner ? `Só de ${owner}` : "Só de outra pessoa";
    case "pending-mine":
      return "aguardando sua confirmação";
    case "pending-other":
      return owner ? `aguardando confirmação de ${owner}` : "aguardando confirmação";
    case "refused-mine":
      return "recusado por você";
    case "refused-other":
      return owner ? `recusado por ${owner}` : "recusado";
    case "split-waiting":
      return "Dividida, a Divisão ainda espera";
    case "left-organizer":
      return "você saiu deste organizador: minha parte";
  }
}

function spokenAmount(cents: number): string {
  // Integer arithmetic only: (cents − centavos) is a multiple of 100.
  const centavos = cents % 100;
  const reais = (cents - centavos) / 100;
  const reaisText = `${reais} ${reais === 1 ? "real" : "reais"}`;
  return centavos === 0
    ? reaisText
    : `${reaisText} e ${centavos} ${centavos === 1 ? "centavo" : "centavos"}`;
}

export function TransactionRow({
  categoryName,
  amountCents,
  dateLabel,
  author,
  marks: marksAsked = [],
  testId = "transaction-row",
  description,
  href,
  organizerName,
  counts: countsAsked = true,
  paidWith = null,
}: TransactionRowProps) {
  const counts = countsAsked && paidWith === null;
  const marks = paidWith === null ? marksAsked : [...marksAsked, paidWith];
  const title = description || categoryName;
  const secondary = description ? categoryName : null;
  const spoken = counts ? `menos ${spokenAmount(amountCents)}` : `${spokenAmount(amountCents)}`;
  const metadata = [dateLabel, organizerName ?? null, secondary, author ?? null, ...marks]
    .filter(Boolean)
    .join(" · ");
  const label = [
    title,
    organizerName ?? null,
    secondary,
    spoken,
    dateLabel,
    author ?? null,
    ...marks,
  ]
    .filter(Boolean)
    .join(", ");
  const className = "flex items-center gap-3 border-b border-border py-3 last:border-b-0";

  const content = (
    <>
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-field bg-secondary text-secondary-foreground"
      >
        <CategoryIcon name={categoryName} className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] leading-[22px] text-foreground">{title}</span>
        <span className="block truncate text-xs leading-4 text-muted-foreground">{metadata}</span>
      </span>
      <span
        data-testid="transaction-amount"
        title={formatBRL(amountCents)}
        className={cn(
          "shrink-0 text-right text-base leading-[22px] font-semibold whitespace-nowrap tabular-nums",
          counts ? "text-expense" : "text-muted-foreground",
        )}
      >
        {counts ? formatSignedBRL(amountCents, "expense") : formatBRL(amountCents)}
      </span>
    </>
  );

  if (href) {
    // A link takes its name from what it shows (WCAG 2.5.3, label in name); the amount in words
    // is added for screen readers after the visible text.
    return (
      <Link
        href={href}
        data-testid={testId}
        className={cn(
          className,
          "-mx-4 px-4 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        )}
      >
        {content}
        <span className="sr-only">, {spoken}</span>
      </Link>
    );
  }
  return (
    <div data-testid={testId} aria-label={label} role="group" className={className}>
      {content}
    </div>
  );
}
