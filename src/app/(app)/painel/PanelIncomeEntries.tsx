"use client";

// [Entradas do mês] of the balance block (intent 261206, U4; BR5.7, R1, R4, R5): it opens the
// dialog of U2 on the panel's month, with the data the page read, and R4 opens R5 for a one-off
// income. Saving reads the panel again, so the balance block shows the new income (NFR9.1). The
// focus goes back to [Entradas do mês] when the dialog closes (interaction-spec
// "PersonBalanceCard").
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import type { MonthEntriesData } from "@/app/_server/personal-income-use-cases";
import type {
  MonthIncomeChangeV1,
  NewOneOffIncomeV1,
  OneOffIncomeV1,
} from "@/personal-income/contracts/personal-income-port.v1";
import { Button } from "@/ui-kit/Button/Button";
import {
  type MonthIncomeLineChange,
  type MonthIncomeSaveResult,
  MonthIncomeDialog,
  monthWord,
} from "@/ui-kit/MonthIncomeDialog/MonthIncomeDialog";
import {
  type OneOffDraft,
  type OneOffField,
  type OneOffFormResult,
  OneOffIncomeForm,
} from "@/ui-kit/OneOffIncomeForm/OneOffIncomeForm";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../app-handlers";
import { APP_MESSAGES, MONTH_INCOME_TOASTS } from "../messages";

const ONE_OFF_FIELDS: Record<string, OneOffField> = {
  "oneOff.date": "date",
  "oneOff.amount": "amount",
  "oneOff.description": "description",
};

export interface PanelIncomeEntriesProps {
  entries: MonthEntriesData;
  saveMonthAction: (input: {
    month: string;
    lines: MonthIncomeChangeV1[];
  }) => Promise<ActionResult<void> & { line?: number }>;
  addOneOffAction: (input: NewOneOffIncomeV1) => Promise<ActionResult<OneOffIncomeV1>>;
  removeOneOffAction: (input: { oneOffId: string }) => Promise<ActionResult<void>>;
}

export function PanelIncomeEntries({
  entries,
  saveMonthAction,
  addOneOffAction,
  removeOneOffAction,
}: PanelIncomeEntriesProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [addingOneOff, setAddingOneOff] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const addRef = useRef<HTMLElement | null>(null);
  const { month, currentMonth, income } = entries;
  const word = monthWord(month, currentMonth);
  const dismiss = useCallback(() => setToast(null), []);

  function done(message: string) {
    setToast(message);
    router.refresh();
  }

  async function save(lines: MonthIncomeLineChange[]): Promise<MonthIncomeSaveResult> {
    const result = await saveMonthAction({ month, lines });
    if (result.ok) return { ok: true };
    if (result.kind === "not_found") router.refresh();
    return {
      ok: false,
      message: result.message,
      line: result.kind === "validation" ? result.line : undefined,
      correlationId: result.correlationId,
    };
  }

  async function addOneOff(draft: OneOffDraft): Promise<OneOffFormResult> {
    const result = await addOneOffAction(draft);
    if (result.ok) return { ok: true, receivedOn: result.value.receivedOn };
    const field = result.reason ? ONE_OFF_FIELDS[result.reason] : undefined;
    return { ok: false, message: result.message, field, correlationId: result.correlationId };
  }

  async function removeOneOff(oneOffId: string): Promise<string | null> {
    try {
      const result = await removeOneOffAction({ oneOffId });
      if (result.ok) {
        done(MONTH_INCOME_TOASTS.oneOffRemoved);
        return null;
      }
      if (result.kind === "not_found") router.refresh();
      return result.correlationId
        ? `${result.message} Código: ${result.correlationId}`
        : result.message;
    } catch {
      return APP_MESSAGES.unexpected;
    }
  }

  return (
    <>
      <Button
        ref={openRef}
        variant="outline"
        size="sm"
        data-testid="balance-income-open"
        onClick={() => setOpen(true)}
      >
        Entradas do mês
      </Button>
      {open ? (
        <MonthIncomeDialog
          key={month}
          month={month}
          currentMonth={currentMonth}
          sources={income.sources.map((line) => ({
            sourceId: line.sourceId,
            name: line.name,
            defaultCents: line.defaultCents,
            adjustedCents: line.adjustedCents,
          }))}
          oneOffs={income.oneOffs}
          affectedSplits={entries.splits.map((split) => ({
            organizer: split.organizerName,
            frozen: split.frozen,
          }))}
          loading={false}
          sourcesHref="/perfil/rendimentos"
          onSave={save}
          onSaved={() => done(MONTH_INCOME_TOASTS.saved(word))}
          onAddOneOff={() => {
            addRef.current = document.activeElement as HTMLElement | null;
            setAddingOneOff(true);
          }}
          onRemoveOneOff={removeOneOff}
          onClose={() => setOpen(false)}
          returnFocus={() => openRef.current?.focus()}
        />
      ) : null}
      {addingOneOff ? (
        <OneOffIncomeForm
          month={month}
          today={entries.today}
          save={addOneOff}
          onSaved={(receivedOn) =>
            done(
              receivedOn.slice(0, 7) === month
                ? MONTH_INCOME_TOASTS.oneOffAdded
                : MONTH_INCOME_TOASTS.oneOffAddedIn(
                    monthWord(receivedOn.slice(0, 7), currentMonth),
                  ),
            )
          }
          onClose={() => setAddingOneOff(false)}
          returnFocus={() => addRef.current?.focus()}
        />
      ) : null}
      <Toast message={toast} onDismiss={dismiss} />
    </>
  );
}
