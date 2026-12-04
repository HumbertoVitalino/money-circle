"use client";

// MonthlyBars (T7, interaction-spec "MonthlyBars"): entradas and saídas of the months of the last
// 6 with any transaction, side by side; entrada in `income` with a solid pattern and saída in
// `chart-5` with a striped one, so color is never the only difference (BR19.5, BR19.13, NFR8.5).
// The chart is decorative for screen readers: "Ver tabela" is an expand button with
// `aria-expanded` that shows a table with the same numbers (AC3.3.1).
import { useId, useState } from "react";
import { formatSignedBRL } from "@/shared-kernel/format-brl";
import { Button } from "@/ui-kit/Button/Button";
import { monthTitle } from "@/ui-kit/TransactionRow/group-by-day";

export interface MonthlyBar {
  month: string; // "YYYY-MM"
  incomeCents: number;
  expenseCents: number;
}

const STRIPES = "repeating-linear-gradient(45deg, var(--chart-5) 0 3px, transparent 3px 6px)";

/** The height of a bar in whole percents of the tallest, in integer arithmetic (NFR5). */
export function barHeight(cents: number, tallestCents: number): number {
  if (tallestCents <= 0 || cents <= 0) return 0;
  return Math.max(2, Number((BigInt(cents) * 100n) / BigInt(tallestCents)));
}

/** "nov" for "2026-11". */
function shortMonth(month: string): string {
  return monthTitle(month).slice(0, 3).toLowerCase();
}

function Legend() {
  return (
    <div className="flex gap-4 pt-2 text-xs text-muted-foreground">
      <span className="flex items-center gap-1">
        <span aria-hidden="true" className="size-3 rounded-sm bg-income" />
        Entradas
      </span>
      <span className="flex items-center gap-1">
        <span
          aria-hidden="true"
          className="size-3 rounded-sm border border-chart-5"
          style={{ backgroundImage: STRIPES }}
        />
        Saídas
      </span>
    </div>
  );
}

export function MonthlyBars({ points }: { points: readonly MonthlyBar[] }) {
  const [open, setOpen] = useState(false);
  const tableId = useId();
  const tallest = Math.max(0, ...points.flatMap((p) => [p.incomeCents, p.expenseCents]));
  return (
    <div data-testid="monthly-bars">
      <div aria-hidden="true" className="flex h-36 items-end gap-3">
        {points.map((point) => (
          <div key={point.month} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-28 items-end gap-1">
              <span
                data-testid="monthly-bar-income"
                className="w-3 rounded-t-sm bg-income"
                style={{ height: `${barHeight(point.incomeCents, tallest)}%` }}
              />
              <span
                data-testid="monthly-bar-expense"
                className="w-3 rounded-t-sm border border-chart-5"
                style={{
                  height: `${barHeight(point.expenseCents, tallest)}%`,
                  backgroundImage: STRIPES,
                }}
              />
            </div>
            <span className="text-xs text-muted-foreground">{shortMonth(point.month)}</span>
          </div>
        ))}
      </div>
      <Legend />
      <Button
        variant="link"
        className="mt-2"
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
        <caption className="sr-only">Entradas e saídas dos últimos 6 meses</caption>
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th scope="col" className="py-1 font-medium">
              Mês
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              Entradas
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
              <td className="py-2 text-right text-income">
                {formatSignedBRL(point.incomeCents, "income")}
              </td>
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
