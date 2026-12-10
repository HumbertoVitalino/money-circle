"use client";

// StartingWealthForm (intent 261206, U4; R3 "Patrimônio", F3, BR1.1 to BR1.4): the dialog of the
// starting wealth. One field in reais (integer cents from the first key, never a float); zero is
// accepted, more than R$ 99.999.999,99 is not (BR1.1). There is no month field: the balance starts
// in the month the value is first informed (BR1.2). When there is already a value, the form says
// before saving that changing it changes every month since the start (BR1.4), as text in the form
// (interaction-spec "Aviso antes de salvar"). A refused value shows its message tied to the field
// and keeps what was typed; a failure to save offers [Tentar de novo]. The focus goes back to the
// button that opened it.
import { Dialog } from "radix-ui";
import { useId, useState } from "react";
import { formatAmountInput } from "@/shared-kernel/amount-input";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { monthWithYear } from "@/ui-kit/PersonBalanceCard/balance-lines";

export type StartingWealthFormResult =
  { ok: true } | { ok: false; message: string; field?: "amount"; correlationId?: string };

export interface StartingWealthFormProps {
  /** The current starting wealth, or null for the first time. */
  current: { amountCents: number; startMonth: string } | null;
  save: (amountCents: number) => Promise<StartingWealthFormResult>;
  onSaved: () => void;
  onClose: () => void;
  returnFocus?: () => void;
}

/** BR1.1: R$ 99.999.999,99. */
export const MAX_WEALTH_CENTS = 9_999_999_999;
export const WEALTH_TOO_LARGE = "Digite um valor até R$ 99.999.999,99";
export const WEALTH_REQUIRED = "Digite um valor em reais";
export const WEALTH_NEGATIVE = "O patrimônio não pode ser negativo. Lance dívidas como gastos.";
const SAVE_FAILED = "Não foi possível salvar. O que você digitou continua aqui.";
/** Intent 261206, U6 (BR1.3, F9): the boxes are not part of the starting wealth. */
export const SAVINGS_HINT = "Não conte o que está nas caixinhas: elas entram no patrimônio total.";

/** BR1.4: the warning before saving a change. */
export function changeWarning(startMonth: string): string {
  return `Mudar o patrimônio muda o saldo de todos os meses desde ${monthWithYear(startMonth)}.`;
}

/** BR1.1: the problem of the typed text, or undefined. A minus sign never reaches the field. */
export function wealthProblem(text: string, cents: number): string | undefined {
  if (text.trim().startsWith("-") || text.trim().startsWith("−")) return WEALTH_NEGATIVE;
  if (text.trim() === "") return WEALTH_REQUIRED;
  if (!Number.isSafeInteger(cents) || cents > MAX_WEALTH_CENTS) return WEALTH_TOO_LARGE;
  return undefined;
}

export function StartingWealthForm(props: StartingWealthFormProps) {
  return (
    <Dialog.Root open onOpenChange={(open) => (open ? undefined : props.onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <Dialog.Content
          data-testid="starting-wealth-dialog"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (props.returnFocus) {
              event.preventDefault();
              props.returnFocus();
            }
          }}
          className="sheet-fit fixed inset-x-0 bottom-0 z-[70] mx-auto w-full max-w-[480px] rounded-t-lg bg-card p-6 shadow-card md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-lg"
        >
          <WealthForm {...props} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function WealthForm({ current, save, onSaved, onClose }: StartingWealthFormProps) {
  const [text, setText] = useState(current ? formatAmountInput(current.amountCents) : "");
  const [cents, setCents] = useState(current?.amountCents ?? 0);
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const amountId = useId();
  const errorId = useId();
  const hintId = useId();
  const savingsHintId = useId();

  async function submit() {
    if (saving) return;
    const problem = wealthProblem(text, cents);
    setFieldError(problem);
    if (problem) return;
    setSaving(true);
    setError(null);
    try {
      const result = await save(cents);
      if (result.ok) {
        onSaved();
        onClose();
        return;
      }
      if (result.field === "amount") {
        setFieldError(result.message);
        return;
      }
      setError(
        result.correlationId ? `${result.message} Código: ${result.correlationId}` : result.message,
      );
    } catch {
      setError(SAVE_FAILED);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        event.stopPropagation();
        void submit();
      }}
    >
      <Dialog.Title className="text-lg leading-[26px] font-semibold">Patrimônio</Dialog.Title>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={amountId} className="text-[13px] leading-[18px] font-medium">
          Quanto você tem hoje
        </label>
        <AmountField
          id={amountId}
          value={text}
          invalid={Boolean(fieldError)}
          describedBy={[fieldError ? errorId : null, hintId, savingsHintId]
            .filter(Boolean)
            .join(" ")}
          onValueChange={(next, value) => {
            setText(next);
            setCents(value);
            setFieldError(undefined);
          }}
          onEnter={() => void submit()}
        />
        {fieldError ? (
          <p
            id={errorId}
            className="text-xs font-medium text-destructive"
            data-testid="starting-wealth-field-error"
          >
            {fieldError}
          </p>
        ) : null}
        <p id={hintId} className="text-xs text-muted-foreground" data-testid="starting-wealth-hint">
          {current
            ? changeWarning(current.startMonth)
            : "Seu saldo começa neste mês, com este valor. Dívidas entram como gastos."}
        </p>
        <p
          id={savingsHintId}
          className="text-xs text-muted-foreground"
          data-testid="starting-wealth-savings-hint"
        >
          {SAVINGS_HINT}
        </p>
      </div>

      {error ? (
        <div role="alert" className="flex flex-col gap-2" data-testid="starting-wealth-error">
          <p className="text-sm font-medium text-destructive">{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            data-testid="starting-wealth-retry"
            onClick={() => void submit()}
          >
            Tentar de novo
          </Button>
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <Button type="submit" block disabled={saving} data-testid="starting-wealth-save">
          {saving ? "Salvando…" : "Salvar"}
        </Button>
        <Dialog.Close asChild>
          <Button type="button" variant="ghost" block data-testid="starting-wealth-cancel">
            Cancelar
          </Button>
        </Dialog.Close>
      </div>
    </form>
  );
}
