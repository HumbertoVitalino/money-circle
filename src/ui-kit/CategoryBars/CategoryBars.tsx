// CategoryBars (T7, interaction-spec "MonthNav e CategoryBars"): one item per category with an
// expense, largest first, each with the sentence "Moradia, R$ 2.000,00, 53%" written and read
// (BR19.3, BR19.13, NFR8.5). The bar is decorative (`aria-hidden`): the text already says it
// all, so color is never the only information. The five chart colors repeat from the sixth
// category on (Q1). Without expenses, the empty state with the kitten (AC3.2.2; intent 261214, U4,
// FR7.2).
import { formatBRL } from "@/shared-kernel/format-brl";
import { EMPTY_TITLE, EmptyState } from "@/ui-kit/States/States";

export interface CategoryBar {
  categoryId: string;
  name: string;
  totalCents: number;
  /** Integer 0..100; the bars of a month add up to 100 (BR19.4). */
  percent: number;
}

export const NO_EXPENSES = "Os gastos do mês aparecem aqui, separados por categoria.";

/** BR19.13: what each bar says, written and read. */
export function categoryBarText(bar: Pick<CategoryBar, "name" | "totalCents" | "percent">) {
  return `${bar.name}, ${formatBRL(bar.totalCents)}, ${bar.percent}%`;
}

/** chart-1 … chart-5, again from the sixth bar (Q1). */
export function chartColor(index: number): string {
  return `var(--chart-${(index % 5) + 1})`;
}

export function CategoryBars({ bars }: { bars: readonly CategoryBar[] }) {
  if (bars.length === 0) return <EmptyState title={EMPTY_TITLE}>{NO_EXPENSES}</EmptyState>;
  return (
    <ul data-testid="category-bars" className="flex flex-col gap-3">
      {bars.map((bar, index) => (
        <li key={bar.categoryId} data-testid="category-bar">
          <p className="text-sm leading-5 text-foreground tabular-nums">{categoryBarText(bar)}</p>
          <div aria-hidden="true" className="mt-1 h-2.5 w-full rounded-full bg-muted">
            <div
              data-testid="category-bar-fill"
              className="h-2.5 rounded-full"
              style={{ width: `${bar.percent}%`, backgroundColor: chartColor(index) }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
