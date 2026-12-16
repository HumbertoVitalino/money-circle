"use client";

// MonthNav (T5, T7, interaction-spec "MonthNav e CategoryBars"): the month's name between the
// arrows "Mês anterior" and "Próximo mês" (intent 261214, FR6.1: in the hand-lettered font),
// announced in an `aria-live` region when it changes. "<" goes back without limit; ">" stops at the
// current month of São Paulo, where it stays focusable with `aria-disabled` and says "Próximo mês,
// indisponível" (BR19.6, NFR8.5). The list (T5) and the summary (T7) use the same navigation.
// Intent 261209 (FR3.1, FR3.7): with `lastMonth` (the Início and the Resumo), ">" goes on up to
// that month, and a month after the current one shows the mark "Futuro"; without it (Painel,
// Divisão, Rendimentos) ">" still stops at the current month (FR3.3).
import { addMonths, monthDistance } from "@/shared-kernel/month-ref";
import { Icon } from "@/ui-kit/Icon/Icon";
import { monthTitle } from "@/ui-kit/TransactionRow/group-by-day";

export interface MonthNavProps {
  /** "YYYY-MM" shown. */
  month: string;
  /** "YYYY-MM" of today in São Paulo: ">" is disabled there unless `lastMonth` goes further. */
  currentMonth: string;
  /** Intent 261209: the last month ">" reaches; the current month when absent. */
  lastMonth?: string;
  onChange: (month: string) => void;
}

const ARROW =
  "flex size-11 shrink-0 items-center justify-center rounded-full text-foreground hover:bg-muted aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground aria-disabled:opacity-50 aria-disabled:hover:bg-transparent";

export function MonthNav({ month, currentMonth, lastMonth, onChange }: MonthNavProps) {
  const limit = lastMonth && monthDistance(currentMonth, lastMonth) > 0 ? lastMonth : currentMonth;
  const atLimit = monthDistance(month, limit) <= 0;
  const future = monthDistance(currentMonth, month) > 0;
  return (
    <div className="flex items-center justify-between gap-2 pt-4" data-testid="month-nav">
      <button
        type="button"
        aria-label="Mês anterior"
        data-testid="month-previous"
        className={ARROW}
        onClick={() => onChange(addMonths(month, -1))}
      >
        <Icon name="back" />
      </button>
      <h2
        className="flex min-w-0 flex-wrap items-center justify-center gap-x-2 type-section text-center"
        data-testid="month-title"
      >
        <span aria-live="polite">{monthTitle(month)}</span>
        {future ? (
          <span
            data-testid="month-future"
            className="rounded-full bg-muted px-2 py-0.5 font-sans text-xs leading-4 font-semibold text-foreground"
          >
            Futuro
          </span>
        ) : null}
      </h2>
      <button
        type="button"
        aria-label={atLimit ? "Próximo mês, indisponível" : "Próximo mês"}
        aria-disabled={atLimit || undefined}
        data-testid="month-next"
        className={ARROW}
        onClick={() => {
          if (!atLimit) onChange(addMonths(month, 1));
        }}
      >
        <Icon name="forward" />
      </button>
    </div>
  );
}
