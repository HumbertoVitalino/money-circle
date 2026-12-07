"use client";

// IncomeSourceForm (intent 261206, U1: R3 of the refined mockups, F1–F3): the dialog of a source
// of the person's own income, in three modes. "Nova fonte" asks for the name, the default amount
// and the start month, which comes in the current month (BR1.1–BR1.3). "Mudar valor a partir
// deste mês" shows the current amount and says that earlier months keep theirs (BR1.6). "Encerrar
// a partir de um mês" asks for the first month that no longer counts (BR1.7). Validation shows
// when leaving a field, tied to it; a field the server refuses shows its message there; a failure
// to save keeps what was typed and offers "Tentar de novo" (AC1.1.3). The amount is integer cents
// from the first key to the request: never a float. The focus goes back to whoever opened it.
import { Dialog } from "radix-ui";
import { useId, useState } from "react";
import type { MonthRef } from "@/shared-kernel/month-ref";
import { formatAmountInput } from "@/shared-kernel/amount-input";
import { formatBRL } from "@/shared-kernel/format-brl";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { TextField } from "@/ui-kit/TextField/TextField";

export type IncomeSourceField = "name" | "amount" | "month";

export type IncomeSourceFormResult =
  { ok: true } | { ok: false; message: string; field?: IncomeSourceField; correlationId?: string };

export type IncomeSourceFormMode =
  | { type: "create" }
  | { type: "change"; name: string; currentCents: number }
  | { type: "end"; name: string; startMonth: MonthRef; endMonth: MonthRef | null };

export interface IncomeSourceDraft {
  name: string;
  defaultCents: number;
  month: MonthRef;
}

export interface IncomeSourceFormProps {
  mode: IncomeSourceFormMode;
  /** The current month in São Paulo, from the server. */
  currentMonth: MonthRef;
  save: (draft: IncomeSourceDraft) => Promise<IncomeSourceFormResult>;
  onSaved: () => void;
  onClose: () => void;
  /** Gives the focus back to the element that opened the dialog. */
  returnFocus?: () => void;
}

export const FIRST_START_MONTH = "2000-01";
const MAX_NAME_CHARS = 60;
const MAX_CENTS = 999_999_999;
const SAVE_FAILED = "Não foi possível salvar. O que você digitou continua aqui.";

const MONTH_NAMES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
] as const;

/** "2026-12" → "dezembro de 2026". */
export function longMonth(month: MonthRef): string {
  return `${MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? ""} de ${month.slice(0, 4)}`;
}

/** "2026-12" → "dez/2026", as in "desde dez/2026". */
export function shortMonth(month: MonthRef): string {
  return `${(MONTH_NAMES[Number(month.slice(5, 7)) - 1] ?? "").slice(0, 3)}/${month.slice(0, 4)}`;
}

/** The month after `month`, with string and integer arithmetic only. */
export function nextMonth(month: MonthRef): MonthRef {
  const year = Number(month.slice(0, 4));
  const number = Number(month.slice(5, 7));
  return number === 12
    ? `${String(year + 1).padStart(4, "0")}-01`
    : `${month.slice(0, 4)}-${String(number + 1).padStart(2, "0")}`;
}

const MONTH_REF = /^\d{4}-(0[1-9]|1[0-2])$/;

export function nameProblem(name: string): string | undefined {
  const trimmed = name.trim();
  return trimmed.length === 0 || [...trimmed].length > MAX_NAME_CHARS
    ? "Informe um nome de até 60 caracteres"
    : undefined;
}

export function amountProblem(cents: number): string | undefined {
  return cents < 1 || cents > MAX_CENTS
    ? "Informe um valor entre R$ 0,01 e R$ 9.999.999,99"
    : undefined;
}

export function startMonthProblem(month: string, currentMonth: MonthRef): string | undefined {
  return MONTH_REF.test(month) && month >= FIRST_START_MONTH && month <= currentMonth
    ? undefined
    : "Escolha um mês entre janeiro de 2000 e o mês atual";
}

export function endMonthProblem(month: string, startMonth: MonthRef): string | undefined {
  return MONTH_REF.test(month) && month > startMonth
    ? undefined
    : "Escolha um mês depois do início da fonte";
}

function titleOf(mode: IncomeSourceFormMode): string {
  if (mode.type === "create") return "Nova fonte";
  if (mode.type === "change") return "Mudar valor a partir deste mês";
  return "Encerrar a partir de um mês";
}

export function IncomeSourceForm(props: IncomeSourceFormProps) {
  return (
    <Dialog.Root open onOpenChange={(open) => (open ? undefined : props.onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <Dialog.Content
          data-testid="income-source-dialog"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (props.returnFocus) {
              event.preventDefault();
              props.returnFocus();
            }
          }}
          className="fixed inset-x-0 bottom-0 z-[70] mx-auto max-h-[100dvh] w-full max-w-[480px] overflow-y-auto rounded-t-lg bg-card p-6 shadow-card md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-lg"
        >
          <SourceForm {...props} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SourceForm({ mode, currentMonth, save, onSaved, onClose }: IncomeSourceFormProps) {
  const initialCents = mode.type === "change" ? mode.currentCents : 0;
  const [name, setName] = useState("");
  const [amountText, setAmountText] = useState(
    mode.type === "change" ? formatAmountInput(initialCents) : "",
  );
  const [cents, setCents] = useState(initialCents);
  const [month, setMonth] = useState<string>(
    mode.type === "end" ? nextMonth(mode.endMonth ?? currentMonth) : currentMonth,
  );
  const [errors, setErrors] = useState<Partial<Record<IncomeSourceField, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const amountId = useId();
  const amountErrorId = useId();
  const amountHintId = useId();

  const asks = {
    name: mode.type === "create",
    amount: mode.type !== "end",
    month: mode.type !== "change",
  };

  function monthProblem(value: string): string | undefined {
    if (mode.type === "end") return endMonthProblem(value, mode.startMonth);
    return startMonthProblem(value, currentMonth);
  }

  function problems(): Partial<Record<IncomeSourceField, string>> {
    return {
      name: asks.name ? nameProblem(name) : undefined,
      amount: asks.amount ? amountProblem(cents) : undefined,
      month: asks.month ? monthProblem(month) : undefined,
    };
  }

  async function submit() {
    if (saving) return;
    const found = problems();
    setErrors(found);
    if (found.name || found.amount || found.month) return;
    setSaving(true);
    setError(null);
    try {
      const result = await save({ name: name.trim(), defaultCents: cents, month });
      if (result.ok) {
        onSaved();
        onClose();
        return;
      }
      if (result.field && asks[result.field]) {
        setErrors({ [result.field]: result.message });
        return;
      }
      setError(
        result.correlationId ? `${result.message} Código: ${result.correlationId}` : result.message,
      );
    } catch {
      // Network failure: what was typed stays (AC1.1.3).
      setError(SAVE_FAILED);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void submit();
      }}
      className="flex flex-col gap-6"
    >
      <Dialog.Title className="text-lg leading-[26px] font-semibold">{titleOf(mode)}</Dialog.Title>
      {mode.type !== "create" ? (
        <p className="text-[15px] font-medium" data-testid="income-source-dialog-name">
          {mode.name}
        </p>
      ) : null}

      {asks.name ? (
        <TextField
          label="Nome"
          value={name}
          maxLength={MAX_NAME_CHARS}
          autoComplete="off"
          data-testid="income-source-name-input"
          error={errors.name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => setErrors((e) => ({ ...e, name: nameProblem(name) }))}
        />
      ) : null}

      {asks.amount ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={amountId} className="text-[13px] leading-[18px] font-medium">
            {mode.type === "change" ? "Valor novo" : "Valor padrão por mês"}
          </label>
          {mode.type === "change" ? (
            <p className="text-xs text-muted-foreground" data-testid="income-source-current">
              Valor atual: {formatBRL(mode.currentCents)}
            </p>
          ) : null}
          <AmountField
            id={amountId}
            value={amountText}
            invalid={Boolean(errors.amount)}
            describedBy={
              [errors.amount ? amountErrorId : null, mode.type === "change" ? amountHintId : null]
                .filter(Boolean)
                .join(" ") || undefined
            }
            onValueChange={(text, value) => {
              setAmountText(text);
              setCents(value);
            }}
            onEnter={() => void submit()}
          />
          {errors.amount ? (
            <p id={amountErrorId} className="text-xs font-medium text-destructive">
              {errors.amount}
            </p>
          ) : null}
          {mode.type === "change" ? (
            <p
              id={amountHintId}
              className="text-xs text-muted-foreground"
              data-testid="income-source-change-hint"
            >
              Vale de {longMonth(currentMonth)} em diante. Os meses anteriores continuam com o valor
              que tinham.
            </p>
          ) : null}
        </div>
      ) : null}

      {asks.month ? (
        <TextField
          label={mode.type === "end" ? "Deixa de contar a partir de" : "Mês de início"}
          type="month"
          value={month}
          min={mode.type === "end" ? nextMonth(mode.startMonth) : FIRST_START_MONTH}
          max={mode.type === "end" ? undefined : currentMonth}
          hint={
            mode.type === "end"
              ? "A fonte conta até o mês anterior. Os meses anteriores continuam como estão."
              : undefined
          }
          data-testid={
            mode.type === "end" ? "income-source-end-input" : "income-source-start-input"
          }
          error={errors.month}
          onChange={(event) => setMonth(event.target.value)}
          onBlur={() => setErrors((e) => ({ ...e, month: monthProblem(month) }))}
        />
      ) : null}

      {error ? (
        <div role="alert" className="flex flex-col gap-2" data-testid="income-source-error">
          <p className="text-sm font-medium text-destructive">{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="income-source-retry"
            onClick={() => void submit()}
          >
            Tentar de novo
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <Button type="submit" block disabled={saving} data-testid="income-source-save">
          {saving ? "Salvando…" : mode.type === "end" ? "Encerrar" : "Salvar"}
        </Button>
        <Dialog.Close asChild>
          <Button type="button" variant="ghost" block data-testid="income-source-cancel">
            Cancelar
          </Button>
        </Dialog.Close>
      </div>
    </form>
  );
}
