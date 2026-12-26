"use client";

// The payment and the transfer of R12 (intent 261206, U5: F11, F12; BR5.1 to BR6.6): the amount
// typed in reais, the date (today by default, never after it) and [Registrar]. The idempotency
// key is generated when the form opens, so a second tap or a retry never records twice
// (NFR3.37); the button is disabled while sending. A payment past the total, or a transfer past
// what is left, is recorded with its warning (BR5.2, BR6.5). The payment form says that interest
// is not computed (BR5.4). Intent 261215 (FR4.1 to FR4.4, FR5.8): the date is the shared DateField
// and the amount enters as in banking apps (AmountField); what is sent does not change.
import { useState } from "react";
import { formatBRL } from "@/shared-kernel/format-brl";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { DateField } from "@/ui-kit/DateField/DateField";

export type RecordKind = "payment" | "transfer";

export type RecordAnswer =
  | { ok: true; value: { recordId: string; replayed: boolean; overCents: number } }
  | { ok: false; message: string; correlationId?: string };

export interface InvoiceRecordFormProps {
  kind: RecordKind;
  /** "YYYY-MM-DD" of today in São Paulo: the default and the last date allowed. */
  today: string;
  submit: (input: {
    amount: string;
    date: string;
    idempotencyKey: string;
  }) => Promise<RecordAnswer>;
  /** After a record: the warning of BR5.2 or BR6.5, or null. */
  onRecorded: (warning: string | null) => void;
  onCancel: () => void;
  /** Injected by the tests. */
  newKey?: () => string;
}

export const NO_INTEREST = "Juros não são calculados. Se houver, lance como um gasto.";

export function overWarning(kind: RecordKind, overCents: number): string | null {
  if (overCents <= 0) return null;
  return kind === "payment"
    ? `O pagamento passa do total em ${formatBRL(overCents)}`
    : `O repasse passa do que falta em ${formatBRL(overCents)}`;
}

export function InvoiceRecordForm(props: InvoiceRecordFormProps) {
  const { kind, today } = props;
  const [key] = useState(() => (props.newKey ?? (() => crypto.randomUUID()))());
  const [amount, setAmount] = useState("");
  const [cents, setCents] = useState(0);
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const label = kind === "payment" ? "Registrar pagamento" : "Registrar repasse";

  async function send() {
    if (sending) return;
    if (cents <= 0) {
      setError("Digite um valor");
      return;
    }
    if (date > today) {
      setError("A data não pode ser depois de hoje");
      return;
    }
    setSending(true);
    setError(null);
    try {
      const answer = await props.submit({ amount, date, idempotencyKey: key });
      if (!answer.ok) {
        setError(
          answer.correlationId
            ? `${answer.message} Código: ${answer.correlationId}`
            : answer.message,
        );
        return;
      }
      props.onRecorded(overWarning(kind, answer.value.overCents));
    } catch {
      setError("Não foi possível registrar. O que você digitou continua aqui.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4 rounded-card bg-card p-4"
      data-testid={`invoice-${kind}-form`}
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <h2 className="type-section">{label}</h2>
      <AmountField
        id={`invoice-${kind}-amount`}
        label={kind === "payment" ? "Valor do pagamento em reais" : "Valor do repasse em reais"}
        value={amount}
        onValueChange={(text, value) => {
          setAmount(text);
          setCents(value);
        }}
      />
      {/* Intent 261215 (FR4.1 to FR4.3): the shared date field; never after today, so no Hoje
          is hidden and Ontem shows. */}
      <DateField
        label="Data"
        value={date}
        onChange={setDate}
        today={today}
        max={today}
        testId={`invoice-${kind}-date`}
      />
      {kind === "payment" ? (
        <p className="type-caption text-muted-foreground" data-testid="invoice-no-interest">
          {NO_INTEREST}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="text-sm font-medium text-destructive"
          data-testid={`invoice-${kind}-error`}
        >
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Button
          type="submit"
          variant="accent"
          disabled={sending}
          aria-disabled={sending}
          data-testid={`invoice-${kind}-submit`}
        >
          {sending ? "Registrando…" : "Registrar"}
        </Button>
        <Button type="button" variant="ghost" onClick={props.onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
