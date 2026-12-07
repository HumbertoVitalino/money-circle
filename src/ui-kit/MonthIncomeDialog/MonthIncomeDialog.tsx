"use client";

// MonthIncomeDialog (intent 261206, U2: R4 of the refined mockups, F1–F3 and F5; BR5.2, BR5.3).
// The entries of one month: a line per source in force with its default and the amount "neste
// mês", the label "ajustado" and "Voltar ao padrão" where the month differs from the default; the
// one-off incomes of the month with [Excluir] (after a confirmation) and [+ Entrada avulsa]; and
// the notices of the Divisões the save changes or that stay frozen, plus the 0% notice when the
// month's income becomes zero, tied to [Salvar] by aria-describedby. [Salvar] sends every changed
// line at once (BR1.8): an amount equal to the default goes back to it (BR1.9). A failure keeps
// every typed value; a failure of a line shows next to it. Amounts are integer cents from the
// first key to the request, never a float. Same Dialog as IncomeSourceForm: a bottom sheet on the
// phone, centred from 768 px; the focus opens on the first field and goes back to [Abrir].
import { Dialog } from "radix-ui";
import { type RefObject, useId, useRef, useState } from "react";
import {
  formatAmountInput,
  normalizeAmountInput,
  parseAmountInput,
} from "@/shared-kernel/amount-input";
import { formatBRL } from "@/shared-kernel/format-brl";
import type { MonthRef } from "@/shared-kernel/month-ref";
import { Button } from "@/ui-kit/Button/Button";
import { longMonth } from "@/ui-kit/IncomeSourceForm/IncomeSourceForm";
import { LoadingRows } from "@/ui-kit/States/States";

export interface MonthIncomeSourceRow {
  sourceId: string;
  name: string;
  /** The default amount in force in the month, integer cents. */
  defaultCents: number;
  /** The adjustment of the month; null without one; 0 is a valid adjustment. */
  adjustedCents: number | null;
}

export interface MonthIncomeOneOffRow {
  oneOffId: string;
  /** "YYYY-MM-DD" */
  receivedOn: string;
  amountCents: number;
  description: string;
}

/** BR3.5: a shared organizer of the month; never an income nor a proportion. */
export interface AffectedSplit {
  organizer: string;
  frozen: boolean;
}

export interface MonthIncomeLineChange {
  sourceId: string;
  /** Integer cents of the month, or null to go back to the default. */
  amountCents: number | null;
}

export type MonthIncomeSaveResult =
  { ok: true } | { ok: false; message: string; line?: number; correlationId?: string };

export interface MonthIncomeDialogProps {
  month: MonthRef;
  /** The current month in São Paulo, from the server. */
  currentMonth: MonthRef;
  sources: readonly MonthIncomeSourceRow[];
  oneOffs: readonly MonthIncomeOneOffRow[];
  affectedSplits?: readonly AffectedSplit[];
  /** The rows of the month are on the way. */
  loading?: boolean;
  /** Where the empty state leads: the sources of R3. */
  sourcesHref: string;
  onSave: (lines: MonthIncomeLineChange[]) => Promise<MonthIncomeSaveResult>;
  /** After a save: the screen says so and reads the month again. */
  onSaved: () => void;
  /** Opens R5 with the date in this month. */
  onAddOneOff: () => void;
  /** Resolves with an error message to show, or null when removed. */
  onRemoveOneOff: (oneOffId: string) => Promise<string | null>;
  onClose: () => void;
  /** Gives the focus back to the element that opened the dialog. */
  returnFocus?: () => void;
}

export const MAX_MONTH_CENTS = 999_999_999;
export const ADJUSTMENT_PROBLEM = "Informe um valor entre R$ 0,00 e R$ 9.999.999,99";
export const EMPTY_SOURCES = "Configure seus rendimentos primeiro";
const SAVE_FAILED = "Não deu certo. Os valores que você digitou continuam aqui.";

/** "dezembro" in the current year, "dezembro de 2025" in another. */
export function monthWord(month: MonthRef, currentMonth: MonthRef): string {
  const long = longMonth(month);
  return month.slice(0, 4) === currentMonth.slice(0, 4) ? long.replace(/ de \d{4}$/, "") : long;
}

/** BR5.3: the notices of R4, frozen or recalculated, and the 0% one when the income is zero. */
export function splitNotices(
  month: string,
  splits: readonly AffectedSplit[],
  incomeIsZero: boolean,
): string[] {
  const notices = splits.map((split) =>
    split.frozen
      ? `A Divisão de ${month} da ${split.organizer} está congelada e não muda.`
      : `A Divisão de ${month} da ${split.organizer} será recalculada.`,
  );
  if (incomeIsZero && splits.length > 0) {
    notices.push(`Com renda zero em ${month}, você fica com 0% nas Divisões desse mês.`);
  }
  return notices;
}

export function adjustmentProblem(cents: number): string | undefined {
  return Number.isSafeInteger(cents) && cents >= 0 && cents <= MAX_MONTH_CENTS
    ? undefined
    : ADJUSTMENT_PROBLEM;
}

/** The amount of the month a row shows before any change: the adjustment, or the default. */
function savedCents(row: MonthIncomeSourceRow): number {
  return row.adjustedCents ?? row.defaultCents;
}

/**
 * BR1.8, BR1.9: the lines whose amount changed, with null for the ones back at the default. A
 * line whose amount is what was saved is not sent.
 */
export function changedLines(
  sources: readonly MonthIncomeSourceRow[],
  cents: Readonly<Record<string, number>>,
): MonthIncomeLineChange[] {
  return sources.flatMap((row) => {
    const typed = cents[row.sourceId] ?? savedCents(row);
    if (typed === savedCents(row)) return [];
    return [{ sourceId: row.sourceId, amountCents: typed === row.defaultCents ? null : typed }];
  });
}

/** "05/12" for "2026-12-05". */
function dayMonth(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

export function MonthIncomeDialog(props: MonthIncomeDialogProps) {
  const firstField = useRef<HTMLInputElement | null>(null);
  return (
    <Dialog.Root open onOpenChange={(open) => (open ? undefined : props.onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <Dialog.Content
          data-testid="month-income-dialog"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            if (firstField.current) {
              event.preventDefault();
              firstField.current.focus();
            }
          }}
          onCloseAutoFocus={(event) => {
            if (props.returnFocus) {
              event.preventDefault();
              props.returnFocus();
            }
          }}
          className="fixed inset-x-0 bottom-0 z-[70] mx-auto flex max-h-[90dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-lg bg-card shadow-card md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-lg"
        >
          <MonthIncomeBody {...props} firstField={firstField} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function MonthIncomeBody({
  month,
  currentMonth,
  sources,
  oneOffs,
  affectedSplits = [],
  loading = false,
  sourcesHref,
  onSave,
  onSaved,
  onAddOneOff,
  onRemoveOneOff,
  onClose,
  firstField,
}: MonthIncomeDialogProps & { firstField: RefObject<HTMLInputElement | null> }) {
  const [texts, setTexts] = useState<Record<string, string>>(() =>
    Object.fromEntries(sources.map((row) => [row.sourceId, formatAmountInput(savedCents(row))])),
  );
  const [lineErrors, setLineErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const noticesId = useId();
  const word = monthWord(month, currentMonth);

  const cents: Record<string, number> = Object.fromEntries(
    sources.map((row) => [
      row.sourceId,
      parseAmountInput(texts[row.sourceId] ?? formatAmountInput(savedCents(row))),
    ]),
  );
  const splitIncome = sources.reduce((sum, row) => sum + (cents[row.sourceId] ?? 0), 0);
  const oneOffTotal = oneOffs.reduce((sum, row) => sum + row.amountCents, 0);
  const notices = splitNotices(word, affectedSplits, sources.length > 0 && splitIncome === 0);

  function setText(sourceId: string, text: string) {
    setTexts((current) => ({ ...current, [sourceId]: text }));
    setLineErrors((current) => {
      const rest = { ...current };
      delete rest[sourceId];
      return rest;
    });
  }

  async function submit() {
    if (saving) return;
    const problems: Record<string, string> = {};
    for (const row of sources) {
      const problem = adjustmentProblem(cents[row.sourceId] ?? 0);
      if (problem) problems[row.sourceId] = problem;
    }
    setLineErrors(problems);
    if (Object.keys(problems).length > 0) return;
    const lines = changedLines(sources, cents);
    if (lines.length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await onSave(lines);
      if (result.ok) {
        onSaved();
        onClose();
        return;
      }
      const failedLine = result.line === undefined ? undefined : lines[result.line];
      if (failedLine) {
        setLineErrors({ [failedLine.sourceId]: result.message });
        return;
      }
      setError(
        result.correlationId ? `${result.message} Código: ${result.correlationId}` : result.message,
      );
    } catch {
      // Network failure: every typed value stays.
      setError(SAVE_FAILED);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void submit();
        }}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex flex-col gap-6 overflow-y-auto p-6">
          <Dialog.Title className="text-lg leading-[26px] font-semibold">
            Entradas de {word}
          </Dialog.Title>

          {loading ? (
            <LoadingRows rows={3} />
          ) : sources.length === 0 ? (
            <div className="flex flex-col gap-2" data-testid="month-income-empty">
              <p className="text-[15px] leading-[22px] text-muted-foreground">{EMPTY_SOURCES}</p>
              <a
                href={sourcesHref}
                className="text-sm font-medium text-primary hover:underline"
                data-testid="month-income-sources-link"
                onClick={onClose}
              >
                Ir para as fontes
              </a>
            </div>
          ) : (
            <ul className="flex flex-col" aria-label={`Fontes em ${word}`}>
              {sources.map((row, index) => {
                const typed = cents[row.sourceId] ?? savedCents(row);
                const adjusted = typed !== row.defaultCents;
                const errorId = `${noticesId}-line-${index}`;
                return (
                  <li
                    key={row.sourceId}
                    className="flex flex-col gap-1.5 border-b border-border py-3 last:border-b-0"
                    data-testid={`month-income-line-${row.name}`}
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[15px] font-medium">{row.name}</span>
                      {adjusted ? (
                        <span
                          className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground"
                          data-testid={`month-income-adjusted-${row.name}`}
                        >
                          ajustado
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Padrão: {formatBRL(row.defaultCents)}
                    </p>
                    <div className="flex items-center gap-3">
                      <span aria-hidden="true" className="text-sm text-muted-foreground">
                        R$
                      </span>
                      <input
                        ref={index === 0 ? firstField : undefined}
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0,00"
                        aria-label={`${row.name} neste mês`}
                        aria-invalid={lineErrors[row.sourceId] ? true : undefined}
                        aria-describedby={lineErrors[row.sourceId] ? errorId : undefined}
                        data-testid={`month-income-input-${row.name}`}
                        value={texts[row.sourceId] ?? ""}
                        onChange={(event) =>
                          setText(row.sourceId, normalizeAmountInput(event.target.value))
                        }
                        className="h-11 w-full min-w-0 rounded-md border border-input bg-transparent px-3 text-[17px] font-semibold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive"
                      />
                      {adjusted ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          data-testid={`month-income-reset-${row.name}`}
                          aria-label={`Voltar ao padrão em ${row.name}`}
                          onClick={() => setText(row.sourceId, formatAmountInput(row.defaultCents))}
                        >
                          Voltar ao padrão
                        </Button>
                      ) : null}
                    </div>
                    {lineErrors[row.sourceId] ? (
                      <p id={errorId} className="text-xs font-medium text-destructive">
                        {lineErrors[row.sourceId]}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}

          <section aria-labelledby={`${noticesId}-oneoffs`} className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <h3 id={`${noticesId}-oneoffs`} className="text-[15px] font-semibold">
                Entradas avulsas
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="month-income-add-one-off"
                onClick={onAddOneOff}
              >
                + Entrada avulsa
              </Button>
            </div>
            {oneOffs.length === 0 ? (
              <p className="text-sm text-muted-foreground" data-testid="month-income-no-one-offs">
                Nenhuma entrada avulsa neste mês.
              </p>
            ) : (
              <ul className="flex flex-col" data-testid="month-income-one-offs">
                {oneOffs.map((row) => (
                  <li
                    key={row.oneOffId}
                    className="flex min-h-12 flex-wrap items-center gap-3 border-b border-border py-2 last:border-b-0"
                    data-testid={`month-income-one-off-${row.description}`}
                  >
                    <span className="flex-1">
                      <span className="block text-sm font-medium">{row.description}</span>
                      <span className="block text-xs text-muted-foreground">
                        {dayMonth(row.receivedOn)}
                      </span>
                    </span>
                    <span className="text-sm font-semibold tabular-nums">
                      {formatBRL(row.amountCents)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`Excluir ${row.description}`}
                      aria-expanded={removing === row.oneOffId}
                      data-testid={`month-income-remove-${row.description}`}
                      onClick={() => setRemoving(row.oneOffId)}
                    >
                      Excluir
                    </Button>
                    {removing === row.oneOffId ? (
                      <RemoveConfirmation
                        row={row}
                        onRemove={async (oneOffId) => {
                          const problem = await onRemoveOneOff(oneOffId);
                          if (!problem) setRemoving(null);
                          return problem;
                        }}
                        onCancel={() => {
                          setRemoving(null);
                          // The focus goes back to [Excluir] of this item.
                          requestAnimationFrame(() =>
                            document
                              .querySelector<HTMLElement>(
                                `[data-testid="month-income-remove-${CSS.escape(row.description)}"]`,
                              )
                              ?.focus(),
                          );
                        }}
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <dl className="grid grid-cols-2 gap-1 text-sm" data-testid="month-income-totals">
            <dt className="text-muted-foreground">Renda do mês</dt>
            <dd className="text-right font-semibold tabular-nums" data-testid="month-income-split">
              {formatBRL(splitIncome)}
            </dd>
            <dt className="text-muted-foreground">Total de entradas</dt>
            <dd className="text-right font-semibold tabular-nums" data-testid="month-income-total">
              {formatBRL(splitIncome + oneOffTotal)}
            </dd>
          </dl>

          {notices.length > 0 ? (
            <ul
              id={noticesId}
              className="flex flex-col gap-1 rounded-md bg-muted p-3 text-sm"
              data-testid="month-income-notices"
            >
              {notices.map((notice) => (
                <li key={notice}>{notice}</li>
              ))}
            </ul>
          ) : null}

          {error ? (
            <div role="alert" className="flex flex-col gap-2" data-testid="month-income-error">
              <p className="text-sm font-medium text-destructive">{error}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="month-income-retry"
                onClick={() => void submit()}
              >
                Tentar de novo
              </Button>
            </div>
          ) : null}
        </div>

        <div className="sticky bottom-0 flex flex-col gap-2 border-t border-border bg-card p-4">
          {sources.length > 0 && !loading ? (
            <Button
              type="submit"
              block
              disabled={saving}
              aria-describedby={notices.length > 0 ? noticesId : undefined}
              data-testid="month-income-save"
            >
              {saving ? "Salvando…" : "Salvar"}
            </Button>
          ) : null}
          <Dialog.Close asChild>
            <Button type="button" variant="ghost" block data-testid="month-income-cancel">
              {sources.length > 0 ? "Cancelar" : "Fechar"}
            </Button>
          </Dialog.Close>
        </div>
      </form>
    </>
  );
}

/**
 * F5: the confirmation of [Excluir] inside the item, so it stays inside R4 and its focus trap
 * (an AlertDialog on top of R4 would sit under it). The focus goes to [Excluir entrada]; a
 * refusal stays on the item, and [Cancelar] gives the focus back to [Excluir].
 */
function RemoveConfirmation({
  row,
  onRemove,
  onCancel,
}: {
  row: MonthIncomeOneOffRow;
  onRemove: (oneOffId: string) => Promise<string | null>;
  onCancel: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const titleId = useId();

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      setProblem(await onRemove(row.oneOffId));
    } catch {
      setProblem("Algo deu errado. Tente de novo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="group"
      aria-labelledby={titleId}
      className="flex w-full flex-col gap-2 rounded-md bg-muted p-3"
      data-testid="month-income-remove-confirm"
    >
      <p id={titleId} className="text-sm font-semibold">
        Excluir entrada avulsa?
      </p>
      <p className="text-sm">
        A entrada sai do total do mês. Para corrigir, exclua e lance de novo.
      </p>
      {problem ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {problem}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="destructive"
          size="sm"
          autoFocus
          disabled={busy}
          data-testid="month-income-remove-yes"
          onClick={() => void confirm()}
        >
          {busy ? "Excluindo…" : "Excluir entrada"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          data-testid="month-income-remove-no"
          onClick={onCancel}
        >
          Cancelar
        </Button>
      </div>
    </div>
  );
}
