"use client";

// MonthNav (T5, T7, interaction-spec "MonthNav e CategoryBars"): the month's name in
// `display-md`, announced in an `aria-live` region when it changes, and the arrows "Mês anterior"
// and "Próximo mês". "<" goes back without limit; ">" stops at the current month of São Paulo,
// where it stays focusable with `aria-disabled` and says "Próximo mês, indisponível" (BR19.6,
// NFR8.5). The list (T5) and the summary (T7) use the same navigation.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addMonths, monthDistance } from "@/shared-kernel/month-ref";
import { monthTitle } from "@/ui-kit/TransactionRow/group-by-day";

export interface MonthNavProps {
  /** "YYYY-MM" shown. */
  month: string;
  /** "YYYY-MM" of today in São Paulo: ">" is disabled there. */
  currentMonth: string;
  onChange: (month: string) => void;
}

const ARROW =
  "flex size-10 items-center justify-center rounded-full text-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring aria-disabled:cursor-not-allowed aria-disabled:text-muted-foreground aria-disabled:opacity-50 aria-disabled:hover:bg-transparent [&_svg]:size-5";

export function MonthNav({ month, currentMonth, onChange }: MonthNavProps) {
  const atCurrent = monthDistance(month, currentMonth) <= 0;
  return (
    <div className="flex items-center justify-between gap-4 pt-6" data-testid="month-nav">
      <h2 className="font-display text-[28px] leading-[34px] font-medium" data-testid="month-title">
        <span aria-live="polite">{monthTitle(month)}</span>
      </h2>
      <div className="flex shrink-0 gap-1">
        <button
          type="button"
          aria-label="Mês anterior"
          data-testid="month-previous"
          className={ARROW}
          onClick={() => onChange(addMonths(month, -1))}
        >
          <ChevronLeft aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={atCurrent ? "Próximo mês, indisponível" : "Próximo mês"}
          aria-disabled={atCurrent || undefined}
          data-testid="month-next"
          className={ARROW}
          onClick={() => {
            if (!atCurrent) onChange(addMonths(month, 1));
          }}
        >
          <ChevronRight aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
