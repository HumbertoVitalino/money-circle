"use client";

// "Lançamentos recorrentes" of the current organizer (T11, F5): each active series with its
// amount, its category or description, the day and the start month, and "Encerrar a partir de…"
// with a month picker (BR15.5, AC2.10.3). From the start month on, the series and every
// occurrence go away; earlier months stay. Intent 261214, U4 (FR6.1, FR7.1): the list in a card and
// the empty one with the kitten asleep. Nothing is recorded here, so nothing is in apricot.
import { useCallback, useId, useRef, useState } from "react";
import type { RecurringItem } from "@/ledger/application/manage-recurring";
import { shortMonth } from "@/ledger/domain/installment-rules";
import { formatBRL } from "@/shared-kernel/format-brl";
import { addMonths, monthRange } from "@/shared-kernel/month-ref";
import { Button } from "@/ui-kit/Button/Button";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";
import { EMPTY_TITLE, EmptyState } from "@/ui-kit/States/States";
import { FIELD_CONTROL } from "@/ui-kit/TextField/TextField";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../../app-handlers";
import { LEDGER_TOASTS } from "../../messages";
import { BackLink } from "../../PanelLink";
import { ScreenHeader } from "../../ScreenHeader";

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
      <BackLink href="/perfil" label="Perfil" testId="back-link" />
      <ScreenHeader title="Recorrentes" underBackLink />

      <main className="flex flex-col gap-4 pt-6">
        {items.length === 0 ? (
          <div data-testid="recurring-empty">
            <EmptyState title={EMPTY_TITLE}>
              Marque “Repetir todo mês” ao registrar um gasto em {organizerName} e ele aparece aqui.
            </EmptyState>
          </div>
        ) : (
          <ul className="rounded-card bg-card px-4" data-testid="recurring-list">
            {items.map((item) => (
              <li
                key={item.seriesId}
                className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 border-b border-border py-3 last:border-b-0"
                data-testid={`recurring-row-${nameOf(item)}`}
              >
                <span className="min-w-36 flex-1">
                  <span className="block type-body break-words">
                    {nameOf(item)} · {organizerName}
                  </span>
                  <span className="block type-caption text-muted-foreground">
                    todo dia {item.dayOfMonth}, desde {shortMonth(item.startMonth)}
                    {item.endMonth ? `, até ${shortMonth(addMonths(item.endMonth, -1))}` : ""}
                  </span>
                </span>
                <span className="text-base font-bold whitespace-nowrap tabular-nums">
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
        <p className="type-caption text-muted-foreground">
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
            <label htmlFor={monthId} className="type-label">
              Encerrar a partir de
            </label>
            <select
              id={monthId}
              value={month}
              data-testid="end-month"
              onChange={(event) => setMonth(event.target.value)}
              className={FIELD_CONTROL}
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
