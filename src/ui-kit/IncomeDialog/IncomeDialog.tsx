"use client";

// IncomeDialog (T8, F1, interaction-spec "Informar renda"): the income of the month, opened with
// the month's own income or the previous month's as a suggestion (BR20.4); who sees its value in
// labelled radio buttons, with the deduction warning of exactly 2 members read with them (BR20.5,
// NFR8.6); the consent box on the first income (BR20.6); "As cotas de outubro vão mudar" before
// saving a change to a past month already computed (BR20.11); "Salvar" disabled with R$ 0,00
// (BR20.3, AC5.1.4). A failure keeps what was typed and offers "Tentar de novo" (NFR9.27). In a
// frozen month the dialog explains why the income no longer changes. The focus goes back to
// whoever opened it.
import { Dialog } from "radix-ui";
import { useId, useState } from "react";
import { normalizeAmountInput } from "@/shared-kernel/amount-input";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";

export type IncomeVisibilityChoice = "proportion" | "amount";

export type IncomeDialogResult = { ok: true } | { ok: false; message: string; retry: boolean };

export interface IncomeDialogProps {
  open: boolean;
  onClose: () => void;
  /** Gives the focus back to the element that opened the dialog. */
  returnFocus?: () => void;
  /** "novembro". */
  monthName: string;
  /** The month's own income, or the suggestion of the previous month (BR20.4). */
  initialCents: number | null;
  suggested: boolean;
  visibility: IncomeVisibilityChoice;
  /** BR20.6: the first income of the organizer asks for the consent. */
  needsConsent: boolean;
  /** BR20.5: exactly 2 members. */
  deductionWarning: boolean;
  /** BR20.11: "As cotas de outubro vão mudar", or null. */
  changeWarning: string | null;
  /** BR20.11: why a frozen month no longer changes, or null. */
  frozenReason: string | null;
  save: (input: {
    amountCents: number;
    visibility: IncomeVisibilityChoice;
    acceptConsent: boolean;
  }) => Promise<IncomeDialogResult>;
  /** Only the visibility changed (income.visibility). */
  chooseVisibility?: (visibility: IncomeVisibilityChoice) => Promise<IncomeDialogResult>;
  onSaved: () => void;
}

export const CONSENT_LABEL =
  "Concordo em usar minha renda só para calcular a divisão deste organizador";
export const DEDUCTION_TEXT =
  "Com 2 pessoas, a outra pode calcular sua renda a partir da proporção.";
const CONSENT_MISSING = "Marque a concordância para salvar";
const SAVE_FAILED = "Não foi possível salvar. O que você digitou continua aqui.";
const MAX_CENTS = 999_999_999;

/** The field's text for integer cents: 600000 → "6.000,00" (integer arithmetic). */
export function centsText(cents: number | null): string {
  if (cents === null) return "";
  const centavos = cents % 100;
  return normalizeAmountInput(`${(cents - centavos) / 100},${String(centavos).padStart(2, "0")}`);
}

export function IncomeDialog(props: IncomeDialogProps) {
  const { open, onClose, returnFocus, monthName } = props;
  return (
    <Dialog.Root open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content
          data-testid="income-dialog"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (returnFocus) {
              event.preventDefault();
              returnFocus();
            }
          }}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[100dvh] w-full max-w-[480px] overflow-y-auto rounded-t-lg bg-card p-6 shadow-card md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-lg"
        >
          <Dialog.Title className="text-lg leading-[26px] font-semibold">
            Renda de {monthName}
          </Dialog.Title>
          {open ? <IncomeForm {...props} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function IncomeForm(props: IncomeDialogProps) {
  const { initialCents, needsConsent, changeWarning, frozenReason } = props;
  const [text, setText] = useState(centsText(initialCents));
  const [cents, setCents] = useState(initialCents ?? 0);
  const [visibility, setVisibility] = useState(props.visibility);
  const [consent, setConsent] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const visibilityId = useId();
  const warningId = useId();
  const hintId = useId();

  if (frozenReason) {
    return (
      <div className="flex flex-col gap-6 pt-4">
        <p data-testid="income-frozen" className="text-[15px] leading-[22px]">
          {frozenReason}
        </p>
        <Dialog.Close asChild>
          <Button variant="outline" block data-testid="income-close">
            Fechar
          </Button>
        </Dialog.Close>
      </div>
    );
  }

  const amountChanged = props.suggested || cents !== (initialCents ?? 0);
  const onlyVisibility =
    !amountChanged &&
    initialCents !== null &&
    !needsConsent &&
    visibility !== props.visibility &&
    props.chooseVisibility !== undefined;
  const tooLarge = cents > MAX_CENTS;
  const canSave = cents > 0 && !tooLarge && !saving;
  const hint = cents === 0 ? "Informe uma renda maior que zero" : null;

  async function submit() {
    if (!canSave) return;
    if (needsConsent && !consent) {
      setError(CONSENT_MISSING);
      setCanRetry(false);
      return;
    }
    if (changeWarning && amountChanged && !props.suggested && !confirming) {
      setConfirming(true);
      return;
    }
    setSaving(true);
    setError(null);
    setCanRetry(false);
    try {
      const result = onlyVisibility
        ? await props.chooseVisibility!(visibility)
        : await props.save({ amountCents: cents, visibility, acceptConsent: consent });
      if (result.ok) {
        props.onSaved();
        props.onClose();
        return;
      }
      setError(result.message);
      setCanRetry(result.retry);
    } catch {
      // Network failure: what was typed stays (NFR9.27).
      setError(SAVE_FAILED);
      setCanRetry(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      className="flex flex-col gap-6 pt-4"
    >
      <div className="flex flex-col gap-1.5">
        <AmountField
          id="income-amount"
          value={text}
          onValueChange={(next, nextCents) => {
            setText(next);
            setCents(nextCents);
            setConfirming(false);
          }}
          describedBy={hintId}
          invalid={tooLarge}
        />
        <p id={hintId} data-testid="income-hint" className="text-xs text-muted-foreground">
          {hint ??
            (props.suggested ? "Sugestão: a renda do mês anterior. Confirme ou altere." : "")}
        </p>
      </div>

      <fieldset
        className="flex flex-col gap-1"
        aria-describedby={props.deductionWarning ? warningId : undefined}
        data-testid="income-visibility"
      >
        <legend className="mb-1 text-[13px] font-medium">Quem vê o valor da sua renda</legend>
        {(
          [
            ["proportion", "Só a proporção"],
            ["amount", "O valor"],
          ] as const
        ).map(([value, label]) => (
          <label key={value} className="flex min-h-11 items-center gap-3 text-[15px]">
            <input
              type="radio"
              name={visibilityId}
              value={value}
              checked={visibility === value}
              data-testid={`income-visibility-${value}`}
              onChange={() => setVisibility(value)}
              className="size-5 accent-[var(--primary)]"
            />
            {label}
          </label>
        ))}
        {props.deductionWarning ? (
          <p
            id={warningId}
            data-testid="income-deduction"
            className="text-[13px] text-muted-foreground"
          >
            {DEDUCTION_TEXT}
          </p>
        ) : null}
      </fieldset>

      {needsConsent ? (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[15px] leading-[22px]">
          <input
            type="checkbox"
            checked={consent}
            required
            aria-required="true"
            data-testid="income-consent"
            onChange={(event) => {
              setConsent(event.target.checked);
              if (event.target.checked) setError(null);
            }}
            className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
          />
          {CONSENT_LABEL}
        </label>
      ) : null}

      {confirming && changeWarning ? (
        <p role="alert" data-testid="income-change-warning" className="text-[15px] font-medium">
          {changeWarning}
        </p>
      ) : null}

      {error ? (
        <div role="alert" className="flex flex-col gap-2">
          <p data-testid="income-error" className="text-sm font-medium text-destructive">
            {error}
          </p>
          {canRetry ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="income-retry"
              disabled={!canSave}
              onClick={() => void submit()}
            >
              Tentar de novo
            </Button>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-2">
        <Button
          type="submit"
          block
          disabled={!canSave}
          aria-disabled={!canSave}
          data-testid="income-save"
        >
          {saving ? "Salvando…" : confirming ? "Confirmar e salvar" : "Salvar"}
        </Button>
        <Dialog.Close asChild>
          <Button type="button" variant="ghost" block data-testid="income-cancel">
            Cancelar
          </Button>
        </Dialog.Close>
      </div>
    </form>
  );
}
