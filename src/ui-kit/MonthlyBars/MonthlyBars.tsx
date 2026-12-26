"use client";

// MonthlyBars (T7, interaction-spec "MonthlyBars"): the saídas of the months of the last 6 with
// any expense, as full bars in `chart-5` (BR19.5, BR19.13, NFR8.5; intent 261214, U4: the stripes
// of the previous identity are gone, and the legend and the table name the bars). Since intent 261206
// (U1: BR4.1) an organizer holds only expenses, so there is no "Entradas" bar. The chart is
// decorative for screen readers: "Ver tabela" is an expand button with `aria-expanded` that shows
// a table with the same numbers (AC3.3.1).
import { useId, useState } from "react";
import { formatSignedBRL } from "@/shared-kernel/format-brl";
import { Button } from "@/ui-kit/Button/Button";
import { monthTitle } from "@/ui-kit/TransactionRow/group-by-day";

export interface MonthlyBar {
  month: string; // "YYYY-MM"
  expenseCents: number;
}

/** The height of a bar in whole percents of the tallest, in integer arithmetic (NFR5). */
export function barHeight(cents: number, tallestCents: number): number {
  if (tallestCents <= 0 || cents <= 0) return 0;
  return Math.max(2, Number((BigInt(cents) * 100n) / BigInt(tallestCents)));
}

/** "nov" for "2026-11". */
function shortMonth(month: string): string {
  return monthTitle(month).slice(0, 3).toLowerCase();
}

export function MonthlyBars({ points }: { points: readonly MonthlyBar[] }) {
  const [open, setOpen] = useState(false);
  const tableId = useId();
  const tallest = Math.max(0, ...points.map((p) => p.expenseCents));
  return (
    <div data-testid="monthly-bars">
      <div aria-hidden="true" className="flex h-36 items-end gap-3">
        {points.map((point) => (
          <div key={point.month} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-28 items-end gap-1">
              <span
                data-testid="monthly-bar-expense"
                className="w-7 rounded-t-md bg-chart-5"
                style={{ height: `${barHeight(point.expenseCents, tallest)}%` }}
              />
            </div>
            <span className="type-caption text-muted-foreground">{shortMonth(point.month)}</span>
          </div>
        ))}
      </div>
      <p className="flex items-center gap-1.5 pt-2 type-caption text-muted-foreground">
        <span aria-hidden="true" className="size-3 rounded-sm bg-chart-5" />
        Saídas
      </p>
      <Button
        variant="link"
        className="mt-1 min-h-11"
        aria-expanded={open}
        aria-controls={tableId}
        data-testid="monthly-table-toggle"
        onClick={() => setOpen((value) => !value)}
      >
        Ver tabela
      </Button>
      <table
        id={tableId}
        hidden={!open}
        data-testid="monthly-table"
        className="mt-2 w-full text-sm tabular-nums"
      >
        <caption className="sr-only">Saídas dos últimos 6 meses</caption>
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th scope="col" className="py-1 font-medium">
              Mês
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              Saídas
            </th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr
              key={point.month}
              data-testid="monthly-table-row"
              className="border-t border-border"
            >
              <th scope="row" className="py-2 text-left font-normal">
                {monthTitle(point.month)}
              </th>
              <td className="py-2 text-right text-expense">
                {formatSignedBRL(point.expenseCents, "expense")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
