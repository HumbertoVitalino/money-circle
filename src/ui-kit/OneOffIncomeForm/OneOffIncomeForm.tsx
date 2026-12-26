"use client";

// OneOffIncomeForm (intent 261206, U2: R5 of the refined mockups, F4; BR2.1–BR2.4). Money that
// comes in once: the date (in the month of R4: today in the current month, otherwise the 1st), the
// amount (AmountField, integer cents, never a float) and the description. The idempotency key is
// generated once per opening, so a retry of the same opening answers the same row (BR2.4).
// Validation shows when leaving a field, tied to it; a field the server refuses shows its message
// there; a failure to save keeps what was typed and offers "Tentar de novo". Intent 261214, U4
// (FR6.5): it is the common Sheet, opened on top of the entries of the month (`stackLevel` 2, the
// layer it had before), with "Salvar" at its foot and a failure right above it. Intent 261215
// (FR4.1 to FR4.4, FR5.8): the date is the shared DateField, from 01/01/2000 to today, and the
// amount enters as in banking apps (AmountField); what is saved does not change.
import { Dialog } from "radix-ui";
import { useId, useState } from "react";
import type { MonthRef } from "@/shared-kernel/month-ref";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { DateField } from "@/ui-kit/DateField/DateField";
import { Sheet } from "@/ui-kit/Sheet/Sheet";
import { TextField } from "@/ui-kit/TextField/TextField";

export type OneOffField = "date" | "amount" | "description";

export interface OneOffDraft {
  receivedOn: string;
  amountCents: number;
  description: string;
  idempotencyKey: string;
}

export type OneOffFormResult =
  | { ok: true; receivedOn: string }
  | { ok: false; message: string; field?: OneOffField; correlationId?: string };

export interface OneOffIncomeFormProps {
  /** The month of R4: the date starts in it. */
  month: MonthRef;
  /** Today in São Paulo ("YYYY-MM-DD"), from the server. */
  today: string;
  save: (draft: OneOffDraft) => Promise<OneOffFormResult>;
  /** After a save, with the date written (it may fall in another month). */
  onSaved: (receivedOn: string) => void;
  onClose: () => void;
  returnFocus?: () => void;
  /** The idempotency key of this opening; crypto.randomUUID by default. */
  newKey?: () => string;
}

export const FIRST_ONE_OFF_DATE = "2000-01-01";
const MAX_CENTS = 999_999_999;
const MAX_DESCRIPTION = 140;
const SAVE_FAILED = "Não foi possível salvar. O que você digitou continua aqui.";
const CIVIL_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** BR2.1: the first date of R5 in the month of R4. */
export function initialDate(month: MonthRef, today: string): string {
  return today.slice(0, 7) === month ? today : `${month}-01`;
}

export function dateProblem(date: string, today: string): string | undefined {
  return CIVIL_DATE.test(date) && date >= FIRST_ONE_OFF_DATE && date <= today
    ? undefined
    : "Escolha uma data entre 01/01/2000 e hoje";
}

export function oneOffAmountProblem(cents: number): string | undefined {
  return cents >= 1 && cents <= MAX_CENTS
    ? undefined
    : "Informe um valor entre R$ 0,01 e R$ 9.999.999,99";
}

export function descriptionProblem(description: string): string | undefined {
  const trimmed = description.trim();
  return trimmed.length === 0 || [...trimmed].length > MAX_DESCRIPTION
    ? "Informe uma descrição de até 140 caracteres"
    : undefined;
}

export function OneOffIncomeForm({
  month,
  today,
  save,
  onSaved,
  onClose,
  returnFocus,
  newKey,
}: OneOffIncomeFormProps) {
  const formId = useId();
  // Once per opening (BR2.4): every retry of this opening sends the same key.
  const [key] = useState(() => (newKey ?? (() => crypto.randomUUID()))());
  const [date, setDate] = useState(() => initialDate(month, today));
  const [amountText, setAmountText] = useState("");
  const [cents, setCents] = useState(0);
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Partial<Record<OneOffField, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const amountId = useId();
  const amountErrorId = useId();

  function problems(): Partial<Record<OneOffField, string>> {
    return {
      date: dateProblem(date, today),
      amount: oneOffAmountProblem(cents),
      description: descriptionProblem(description),
    };
  }

  async function submit() {
    if (saving) return;
    const found = problems();
    setErrors(found);
    if (found.date || found.amount || found.description) return;
    setSaving(true);
    setError(null);
    try {
      const result = await save({
        receivedOn: date,
        amountCents: cents,
        description: description.trim(),
        idempotencyKey: key,
      });
      if (result.ok) {
        onSaved(result.receivedOn);
        onClose();
        return;
      }
      if (result.field) {
        setErrors({ [result.field]: result.message });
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
    <Sheet
      title="Entrada avulsa"
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      stackLevel={2}
      returnFocus={returnFocus}
      testId="one-off-dialog"
      footer={
        <div className="flex flex-col gap-3">
          {error ? (
            <div role="alert" className="flex flex-col gap-2" data-testid="one-off-error">
              <p className="type-label text-destructive">{error}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="one-off-retry"
                onClick={() => void submit()}
              >
                Tentar de novo
              </Button>
            </div>
          ) : null}
          <Button
            type="submit"
            form={formId}
            variant="accent"
            block
            disabled={saving}
            data-testid="one-off-save"
          >
            {saving ? "Salvando…" : "Salvar"}
          </Button>
          <Dialog.Close asChild>
            <Button type="button" variant="ghost" block data-testid="one-off-cancel">
              Cancelar
            </Button>
          </Dialog.Close>
        </div>
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void submit();
        }}
        className="flex flex-col gap-6"
      >
        {/* Intent 261215 (FR4.1 to FR4.3): the shared date field, with this form's limits. */}
        <DateField
          label="Data"
          value={date}
          onChange={setDate}
          today={today}
          min={FIRST_ONE_OFF_DATE}
          max={today}
          testId="one-off-date-input"
          error={errors.date}
          onBlur={() => setErrors((e) => ({ ...e, date: dateProblem(date, today) }))}
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor={amountId} className="type-label text-foreground">
            Valor
          </label>
          <AmountField
            id={amountId}
            value={amountText}
            invalid={Boolean(errors.amount)}
            describedBy={errors.amount ? amountErrorId : undefined}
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
        </div>

        <TextField
          label="Descrição"
          value={description}
          maxLength={MAX_DESCRIPTION}
          autoComplete="off"
          data-testid="one-off-description-input"
          error={errors.description}
          onChange={(event) => setDescription(event.target.value)}
          onBlur={() => setErrors((e) => ({ ...e, description: descriptionProblem(description) }))}
        />
      </form>
    </Sheet>
  );
}
