"use client";

// Perfil > Rendimentos (intent 261206, U1: R3, sources part; F1–F5, AC1.1.1–AC1.1.5). The list
// of the person's own sources and the dialogs to add, change from this month, end from a month
// and delete one (with the warning of Q2). After each action the server data is read again, so
// the total of the month and the sections always come from the server. The focus goes back to
// the button that opened a dialog; a toast says what was done.
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import type { IncomeSourcesData } from "@/app/_server/personal-income-use-cases";
import type { IncomeSourceV1 } from "@/personal-income/contracts/personal-income-port.v1";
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
import { Toast } from "@/ui-kit/Toast/Toast";
import type { ActionResult } from "../../app-handlers";
import { APP_MESSAGES, INCOME_SOURCE_TOASTS } from "../../messages";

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
        <h1 className="pt-4 font-display text-[40px] leading-[46px] font-semibold tracking-tight">
          Rendimentos
        </h1>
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
