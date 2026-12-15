"use client";

// "Lançamentos recorrentes" of the current organizer (T11, F5): each active series with its
// amount, its category or description, the day and the start month, and "Encerrar a partir de…"
// with a month picker (BR15.5, AC2.10.3). From the start month on, the series and every
// occurrence go away; earlier months stay.
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useCallback, useId, useRef, useState } from "react";
import type { RecurringItem } from "@/ledger/application/manage-recurring";
import { shortMonth } from "@/ledger/domain/installment-rules";
import { formatBRL } from "@/shared-kernel/format-brl";
import { addMonths, monthRange } from "@/shared-kernel/month-ref";
import { Button } from "@/ui-kit/Button/Button";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../../app-handlers";
import { LEDGER_TOASTS } from "../../messages";

export interface RecurringScreenProps {
  organizerId: string;
  organizerName: string;
  currentMonth: string;
  items: RecurringItem[];
  endAction: (input: {
    organizerId: string;
    seriesId: string;
    fromMonth: string;
  }) => Promise<ActionResult<{ seriesId: string; deleted: boolean }>>;
}

/** The months offered to end a series: from its start up to 12 months after the current one. */
export function endMonthsOf(item: RecurringItem, currentMonth: string): string[] {
  const last = addMonths(currentMonth, 12);
  const months = monthRange(item.startMonth, last);
  return item.endMonth ? months.filter((m) => m < item.endMonth!) : months;
}

export function RecurringScreen(props: RecurringScreenProps) {
  const { organizerId, organizerName, currentMonth } = props;
  const [items, setItems] = useState(props.items);
  const [ending, setEnding] = useState<RecurringItem | null>(null);
  const [month, setMonth] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const monthId = useId();
  const dismissToast = useCallback(() => setToast(null), []);

  function open(item: RecurringItem, opener: HTMLElement) {
    openerRef.current = opener;
    const next = addMonths(currentMonth, 1);
    setMonth(next > item.startMonth ? next : item.startMonth);
    setEnding(item);
  }

  async function end(): Promise<string | null> {
    if (!ending) return null;
    try {
      const result = await props.endAction({
        organizerId,
        seriesId: ending.seriesId,
        fromMonth: month,
      });
      if (!result.ok) {
        return result.correlationId
          ? `${result.message} Código: ${result.correlationId}`
          : result.message;
      }
      setItems((current) =>
        result.value.deleted || month <= currentMonth
          ? current.filter((i) => i.seriesId !== ending.seriesId)
          : current.map((i) => (i.seriesId === ending.seriesId ? { ...i, endMonth: month } : i)),
      );
      setToast(LEDGER_TOASTS.seriesEnded);
      return null;
    } catch {
      return "Não foi possível encerrar. Tente de novo.";
    }
  }

  const nameOf = (item: RecurringItem) => item.description || item.categoryName;

  return (
    <>
      <header className="pt-6">
        <Link
          href="/perfil"
          data-testid="back-link"
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Perfil
        </Link>
        <div className="flex items-center justify-between gap-4 pt-2">
          <h1 className="type-title">Recorrentes</h1>
          <ThemeToggle />
        </div>
      </header>

      <main className="flex flex-col gap-6 pt-8">
        {items.length === 0 ? (
          <p className="text-[15px] text-muted-foreground" data-testid="recurring-empty">
            Nenhum lançamento recorrente em {organizerName}. Marque “Repetir todo mês” ao registrar.
          </p>
        ) : (
          <ul className="rounded-lg bg-card px-4" data-testid="recurring-list">
            {items.map((item) => (
              <li
                key={item.seriesId}
                className="flex items-center gap-3 border-b border-border py-3 last:border-b-0"
                data-testid={`recurring-row-${nameOf(item)}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px]">
                    {nameOf(item)} · {organizerName}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    todo dia {item.dayOfMonth}, desde {shortMonth(item.startMonth)}
                    {item.endMonth ? `, até ${shortMonth(addMonths(item.endMonth, -1))}` : ""}
                  </span>
                </span>
                <span className="text-[15px] font-semibold tabular-nums">
                  {formatBRL(item.amountCents)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Encerrar ${nameOf(item)}`}
                  data-testid={`recurring-end-${nameOf(item)}`}
                  onClick={(event) => open(item, event.currentTarget)}
                >
                  Encerrar
                </Button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[13px] text-muted-foreground">
          Para mudar o valor a partir de um mês, abra o lançamento daquele mês e escolha “Este e os
          próximos”.
        </p>
      </main>

      <ConfirmDialog
        open={ending !== null}
        title={ending ? `Encerrar ${nameOf(ending)}?` : ""}
        impact="O mês escolhido e os seguintes deixam de ter este lançamento. Os anteriores ficam."
        confirmLabel="Encerrar"
        loadingLabel="Encerrando…"
        onConfirm={end}
        onClose={() => setEnding(null)}
        returnFocus={() => openerRef.current?.focus()}
        testId="end-dialog"
      >
        {ending ? (
          <div className="mt-4 flex flex-col gap-1.5">
            <label htmlFor={monthId} className="text-[13px] font-medium">
              Encerrar a partir de
            </label>
            <select
              id={monthId}
              value={month}
              data-testid="end-month"
              onChange={(event) => setMonth(event.target.value)}
              className="h-11 rounded-md border border-input bg-card px-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {endMonthsOf(ending, currentMonth).map((m) => (
                <option key={m} value={m}>
                  {shortMonth(m)}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </ConfirmDialog>
      <Toast message={toast} onDismiss={dismissToast} />
    </>
  );
}
