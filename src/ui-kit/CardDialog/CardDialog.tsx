"use client";

// The card dialog (T9, F6; BR16.1): name and closing day of a new card, or of one of the
// person's cards. Used by the cards screen and on top of the quick record when there is no card
// yet (BR17.5). Validation shows when leaving a field, tied to it; a failure keeps what was typed
// and offers "Tentar de novo" (NFR9.20); the focus goes back to whoever opened it (NFR8.4).
// Intent 261214, U4 (FR6.5): it is the common Sheet, one level up (`stackLevel` 1, the layer it
// had before), with "Salvar" at its foot and the failure right above it.
import { Dialog } from "radix-ui";
import { useId, useState } from "react";
import { Button } from "@/ui-kit/Button/Button";
import { Sheet } from "@/ui-kit/Sheet/Sheet";
import { TextField } from "@/ui-kit/TextField/TextField";

export interface CardDraft {
  name: string;
  closingDay: number;
}

export type CardDialogResult<T> =
  { ok: true; value: T } | { ok: false; message: string; correlationId?: string };

export interface CardDialogProps<T> {
  title: string;
  initial?: CardDraft;
  save: (draft: CardDraft) => Promise<CardDialogResult<T>>;
  onSaved: (value: T) => void;
  onClose: () => void;
  /** Gives the focus back to the element that opened the dialog. */
  returnFocus?: () => void;
}

const SAVE_FAILED = "Não foi possível salvar. O que você digitou continua aqui.";

export function nameProblem(name: string): string | undefined {
  const trimmed = name.trim();
  if (trimmed.length === 0) return "Informe um nome";
  if ([...trimmed].length > 40) return "Use até 40 caracteres";
  return undefined;
}

export function dayProblem(day: string): string | undefined {
  const value = Number(day);
  return /^\d{1,2}$/.test(day) && value >= 1 && value <= 31
    ? undefined
    : "Informe um dia entre 1 e 31";
}

export function CardDialog<T>({
  title,
  initial,
  save,
  onSaved,
  onClose,
  returnFocus,
}: CardDialogProps<T>) {
  const formId = useId();
  const [name, setName] = useState(initial?.name ?? "");
  const [day, setDay] = useState(initial ? String(initial.closingDay) : "");
  const [nameError, setNameError] = useState<string | undefined>();
  const [dayError, setDayError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    if (saving) return;
    const problems = { name: nameProblem(name), day: dayProblem(day) };
    setNameError(problems.name);
    setDayError(problems.day);
    if (problems.name || problems.day) return;
    setSaving(true);
    setError(null);
    try {
      const result = await save({ name: name.trim(), closingDay: Number(day) });
      if (result.ok) {
        onSaved(result.value);
        onClose();
        return;
      }
      setError(
        result.correlationId ? `${result.message} Código: ${result.correlationId}` : result.message,
      );
    } catch {
      // Network failure: what was typed stays (NFR9.20).
      setError(SAVE_FAILED);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      title={title}
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      stackLevel={1}
      returnFocus={returnFocus}
      testId="card-dialog"
      footer={
        <div className="flex flex-col gap-3">
          {error ? (
            <div role="alert" className="flex flex-col gap-2" data-testid="card-dialog-error">
              <p className="type-label text-destructive">{error}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                data-testid="card-dialog-retry"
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
            data-testid="card-save"
          >
            {saving ? "Salvando…" : "Salvar"}
          </Button>
          <Dialog.Close asChild>
            <Button type="button" variant="ghost" block data-testid="card-cancel">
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
        <TextField
          label="Nome"
          value={name}
          maxLength={60}
          autoComplete="off"
          data-testid="card-name-input"
          error={nameError}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => setNameError(nameProblem(name))}
        />
        <TextField
          label="Dia de fechamento (1 a 31)"
          value={day}
          inputMode="numeric"
          maxLength={2}
          autoComplete="off"
          data-testid="card-closing-day-input"
          error={dayError}
          onChange={(event) => setDay(event.target.value.replace(/\D/g, ""))}
          onBlur={() => setDayError(dayProblem(day))}
        />
      </form>
    </Sheet>
  );
}
