// One line of the month list (BR4.11, TransactionRow of the design system): category icon,
// category name, metadata and the amount with an explicit sign (− U+2212 for expenses, never
// red; + for incomes). The author is shown only in shared organizers.
import { formatBRL, formatSignedBRL } from "@/shared-kernel/format-brl";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "./category-icon";

export interface TransactionRowProps {
  categoryName: string;
  amountCents: number;
  kind: "expense" | "income";
  /** Date label of the group ("Hoje", "Ontem", "dd/mm"), used for the screen reader text. */
  dateLabel: string;
  /** Only in shared organizers. */
  author?: string | null;
  marks?: string[];
  testId?: string;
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
  kind,
  dateLabel,
  author,
  marks = [],
  testId = "transaction-row",
}: TransactionRowProps) {
  const metadata = [dateLabel, author ?? null, ...marks].filter(Boolean).join(" · ");
  const label = [
    categoryName,
    `${kind === "expense" ? "menos" : "mais"} ${spokenAmount(amountCents)}`,
    dateLabel,
    author ?? null,
    ...marks,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div
      data-testid={testId}
      aria-label={label}
      role="group"
      className="flex items-center gap-3 border-b border-border py-3 last:border-b-0"
    >
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground"
      >
        <CategoryIcon name={categoryName} className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] leading-[22px] text-foreground">
          {categoryName}
        </span>
        <span className="block truncate text-xs leading-4 text-muted-foreground">{metadata}</span>
      </span>
      <span
        data-testid="transaction-amount"
        title={formatBRL(amountCents)}
        className={cn(
          "shrink-0 text-right text-base leading-[22px] font-semibold whitespace-nowrap tabular-nums",
          kind === "income" ? "text-income" : "text-expense",
        )}
      >
        {formatSignedBRL(amountCents, kind)}
      </span>
    </div>
  );
}
