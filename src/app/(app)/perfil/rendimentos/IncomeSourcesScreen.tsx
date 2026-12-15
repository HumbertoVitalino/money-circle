"use client";

// Perfil > Rendimentos (intent 261206, U1: R3, sources part; F1–F5, AC1.1.1–AC1.1.5). The list
// of the person's own sources and the dialogs to add, change from this month, end from a month
// and delete one (with the warning of Q2). After each action the server data is read again, so
// the total of the month and the sections always come from the server. The focus goes back to
// the button that opened a dialog; a toast says what was done. U2 (BR5.1–BR5.3, F1–F5): the
// section "Entradas do mês" with the month of `?mes` (MonthNav, never a future month nor one
// before 2000-01) and [Abrir], which opens R4; R4 opens R5 for a one-off income. U4 (R3): the
// "Patrimônio" section closes the screen.
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useRef, useState, useTransition } from "react";
import type { IncomeSourcesData, MonthEntriesData } from "@/app/_server/personal-income-use-cases";
import type {
  IncomeSourceV1,
  MonthIncomeChangeV1,
  NewOneOffIncomeV1,
  OneOffIncomeV1,
} from "@/personal-income/contracts/personal-income-port.v1";
import { formatBRL } from "@/shared-kernel/format-brl";
import { Button } from "@/ui-kit/Button/Button";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";
import {
  IncomeSourceForm,
  type IncomeSourceField,
  type IncomeSourceFormMode,
  type IncomeSourceFormResult,
} from "@/ui-kit/IncomeSourceForm/IncomeSourceForm";
import {
  type IncomeSourceAction,
  IncomeSourceList,
} from "@/ui-kit/IncomeSourceList/IncomeSourceList";
import {
  type MonthIncomeLineChange,
  type MonthIncomeSaveResult,
  MonthIncomeDialog,
  monthWord,
} from "@/ui-kit/MonthIncomeDialog/MonthIncomeDialog";
import { MonthNav } from "@/ui-kit/MonthNav/MonthNav";
import {
  type OneOffDraft,
  type OneOffField,
  type OneOffFormResult,
  OneOffIncomeForm,
} from "@/ui-kit/OneOffIncomeForm/OneOffIncomeForm";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../../app-handlers";
import { APP_MESSAGES, INCOME_SOURCE_TOASTS, MONTH_INCOME_TOASTS } from "../../messages";

type Answer<T> = Promise<ActionResult<T>>;

export interface IncomeSourcesScreenProps {
  data: IncomeSourcesData;
  createAction: (input: {
    name: string;
    defaultCents: number;
    startMonth: string;
  }) => Answer<IncomeSourceV1>;
  changeAction: (input: { sourceId: string; defaultCents: number }) => Answer<IncomeSourceV1>;
  endAction: (input: { sourceId: string; fromMonth: string }) => Answer<void>;
  deleteAction: (input: { sourceId: string }) => Answer<void>;
  /** U2: the section "Entradas do mês" (BR5.1), R4 and R5. */
  entries: MonthEntriesData;
  saveMonthAction: (input: {
    month: string;
    lines: MonthIncomeChangeV1[];
  }) => Promise<ActionResult<void> & { line?: number }>;
  addOneOffAction: (input: NewOneOffIncomeV1) => Answer<OneOffIncomeV1>;
  removeOneOffAction: (input: { oneOffId: string }) => Answer<void>;
  /** Intent 261206, U4 (R3): the "Patrimônio" section, after the month's entries. */
  wealth?: ReactNode;
}

/** Q2 of the functional design: the warning before deleting a source. */
export const DELETE_IMPACT =
  "A fonte sai de todos os meses. A Divisão dos meses que não estão congelados muda. Os meses congelados ficam como estão.";

const FIELD_OF_REASON: Record<string, IncomeSourceField> = {
  "incomeSource.name": "name",
  "incomeSource.amount": "amount",
  "incomeSource.startMonth": "month",
  "incomeSource.endMonth": "month",
};

function formResult(result: ActionResult<unknown>): IncomeSourceFormResult {
  if (result.ok) return { ok: true };
  const field = result.reason ? FIELD_OF_REASON[result.reason] : undefined;
  return { ok: false, message: result.message, field, correlationId: result.correlationId };
}

function failureText(result: ActionResult<unknown>): string | null {
  if (result.ok) return null;
  return result.correlationId
    ? `${result.message} Código: ${result.correlationId}`
    : result.message;
}

type Editing =
  | { mode: IncomeSourceFormMode; source: IncomeSourceV1 | null }
  | { mode: "delete"; source: IncomeSourceV1 };

export function IncomeSourcesScreen(props: IncomeSourcesScreenProps) {
  const { data } = props;
  const router = useRouter();
  const [editing, setEditing] = useState<Editing | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const openerKey = useRef("add");

  const focusKey = useCallback((key: string) => {
    const targets = mainRef.current?.querySelectorAll<HTMLElement>("[data-focus-key]") ?? [];
    // A deleted or ended source has no button any more: the focus goes to "Adicionar fonte".
    const target =
      [...targets].find((element) => element.dataset.focusKey === key) ??
      [...targets].find((element) => element.dataset.focusKey === "add");
    target?.focus();
  }, []);
  const dismissToast = useCallback(() => setToast(null), []);

  function done(message: string) {
    setToast(message);
    router.refresh();
  }

  function onAction(action: IncomeSourceAction, source: IncomeSourceV1, opener: string) {
    openerKey.current = opener;
    if (action === "delete") setEditing({ mode: "delete", source });
    else if (action === "change") {
      setEditing({
        mode: { type: "change", name: source.name, currentCents: source.currentDefaultCents },
        source,
      });
    } else {
      setEditing({
        mode: {
          type: "end",
          name: source.name,
          startMonth: source.startMonth,
          endMonth: source.endMonth,
        },
        source,
      });
    }
  }

  async function save(
    mode: IncomeSourceFormMode,
    source: IncomeSourceV1 | null,
    draft: { name: string; defaultCents: number; month: string },
  ): Promise<IncomeSourceFormResult> {
    if (mode.type === "create") {
      return formResult(
        await props.createAction({
          name: draft.name,
          defaultCents: draft.defaultCents,
          startMonth: draft.month,
        }),
      );
    }
    const sourceId = source?.sourceId ?? "";
    if (mode.type === "change") {
      return formResult(await props.changeAction({ sourceId, defaultCents: draft.defaultCents }));
    }
    return formResult(await props.endAction({ sourceId, fromMonth: draft.month }));
  }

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
          <h1 className="type-title">Rendimentos</h1>
          <ThemeToggle />
        </div>
      </header>

      <main ref={mainRef} className="pt-8">
        <IncomeSourceList
          month={data.month}
          open={data.open}
          ended={data.ended}
          monthTotalCents={data.monthTotalCents}
          onAdd={() => {
            openerKey.current = "add";
            setEditing({ mode: { type: "create" }, source: null });
          }}
          onAction={onAction}
        />
        <MonthEntriesSection
          entries={props.entries}
          saveMonthAction={props.saveMonthAction}
          addOneOffAction={props.addOneOffAction}
          removeOneOffAction={props.removeOneOffAction}
          onDone={done}
        />
        {props.wealth}
      </main>

      {editing && editing.mode !== "delete" ? (
        <IncomeSourceForm
          mode={editing.mode}
          currentMonth={data.month}
          save={(draft) => save(editing.mode as IncomeSourceFormMode, editing.source, draft)}
          onSaved={() => {
            const mode = editing.mode as IncomeSourceFormMode;
            done(
              mode.type === "create"
                ? INCOME_SOURCE_TOASTS.created
                : mode.type === "change"
                  ? INCOME_SOURCE_TOASTS.changed
                  : INCOME_SOURCE_TOASTS.ended,
            );
          }}
          onClose={() => setEditing(null)}
          returnFocus={() => focusKey(openerKey.current)}
        />
      ) : null}

      <ConfirmDialog
        open={editing?.mode === "delete"}
        title={editing?.mode === "delete" ? `Excluir ${editing.source.name}?` : "Excluir fonte?"}
        impact={DELETE_IMPACT}
        confirmLabel="Excluir fonte"
        loadingLabel="Excluindo…"
        testId="income-source-delete-dialog"
        onConfirm={async () => {
          if (editing?.mode !== "delete") return null;
          try {
            const result = await props.deleteAction({ sourceId: editing.source.sourceId });
            const problem = failureText(result);
            if (!problem) done(INCOME_SOURCE_TOASTS.deleted);
            return problem;
          } catch {
            return APP_MESSAGES.unexpected;
          }
        }}
        onClose={() => setEditing(null)}
        returnFocus={() => focusKey(openerKey.current)}
      />
      <Toast message={toast} onDismiss={dismissToast} />
    </>
  );
}

/** The first month the section reaches (BR5.1 of U2). */
const FIRST_ENTRIES_MONTH = "2000-01";

const ONE_OFF_FIELDS: Record<string, OneOffField> = {
  "oneOff.date": "date",
  "oneOff.amount": "amount",
  "oneOff.description": "description",
};

interface MonthEntriesSectionProps {
  entries: MonthEntriesData;
  saveMonthAction: IncomeSourcesScreenProps["saveMonthAction"];
  addOneOffAction: IncomeSourcesScreenProps["addOneOffAction"];
  removeOneOffAction: IncomeSourcesScreenProps["removeOneOffAction"];
  /** Shows the toast and reads the server data again. */
  onDone: (message: string) => void;
}

/**
 * U2 (BR5.1, F1): "Entradas do mês". The month comes from the address (`?mes`); the arrows change
 * it, never past the current month nor before 2000-01. [Abrir] opens R4 for that month with the
 * data the page read; R4 opens R5. After a save R4 closes and the focus goes back to [Abrir].
 */
function MonthEntriesSection({
  entries,
  saveMonthAction,
  addOneOffAction,
  removeOneOffAction,
  onDone,
}: MonthEntriesSectionProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [addingOneOff, setAddingOneOff] = useState(false);
  const openRef = useRef<HTMLButtonElement>(null);
  const addRef = useRef<HTMLElement | null>(null);
  const { month, currentMonth, income } = entries;
  const word = monthWord(month, currentMonth);

  function goTo(next: string) {
    if (next < FIRST_ENTRIES_MONTH || next > currentMonth) return;
    startTransition(() => router.push(`/perfil/rendimentos?mes=${next}`, { scroll: false }));
  }

  async function save(lines: MonthIncomeLineChange[]): Promise<MonthIncomeSaveResult> {
    const result = await saveMonthAction({ month, lines });
    if (result.ok) return { ok: true };
    // NOT_FOUND: a source left meanwhile; nothing was written and R4 reads the month again.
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
        onDone(MONTH_INCOME_TOASTS.oneOffRemoved);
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
    <section
      aria-labelledby="month-income-heading"
      className="flex flex-col gap-3 pt-10"
      data-testid="month-income-section"
    >
      <h2 id="month-income-heading" className="text-lg leading-[26px] font-semibold">
        Entradas do mês
      </h2>
      <MonthNav month={month} currentMonth={currentMonth} onChange={goTo} />
      <dl className="grid grid-cols-2 gap-1 text-sm" aria-busy={pending || undefined}>
        <dt className="text-muted-foreground">Renda do mês</dt>
        <dd
          className="text-right font-semibold tabular-nums"
          data-testid="month-income-section-split"
        >
          {formatBRL(income.splitIncomeCents)}
        </dd>
        <dt className="text-muted-foreground">Total de entradas</dt>
        <dd
          className="text-right font-semibold tabular-nums"
          data-testid="month-income-section-total"
        >
          {formatBRL(income.totalIncomeCents)}
        </dd>
      </dl>
      <Button
        ref={openRef}
        type="button"
        variant="outline"
        disabled={pending}
        aria-label={`Abrir entradas de ${word}`}
        data-testid="month-income-open"
        onClick={() => setOpen(true)}
      >
        Abrir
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
          loading={pending}
          sourcesHref="/perfil/rendimentos"
          onSave={save}
          onSaved={() => onDone(MONTH_INCOME_TOASTS.saved(word))}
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
            onDone(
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
    </section>
  );
}
