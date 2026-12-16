"use client";

// The dialogs of R13 (intent 261206, U6: F2 to F5, F7). Each keeps what was typed until it saves:
// a refusal shows its text in the dialog, tied to the form, and nothing is lost (F2.5, NFR9.20).
// The investment and the redemption create their idempotency key when the dialog opens, so a
// second tap or a retry never records twice (BR1.11). While the amount and the date of an
// investment are typed, the dialog tells, as text and never as a block, when the balance of the
// date's month would go negative (BR1.5, role="status").
import { Dialog } from "radix-ui";
import { type ReactNode, useId, useRef, useState } from "react";
import { formatAmountInput } from "@/shared-kernel/amount-input";
import { formatBRL } from "@/shared-kernel/format-brl";
import { negativeAfterInvest } from "@/savings/domain/movement";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { monthWord } from "@/ui-kit/PersonBalanceCard/balance-lines";
import { Sheet } from "@/ui-kit/Sheet/Sheet";
import { TextField } from "@/ui-kit/TextField/TextField";
import { negativeBalanceNotice, SAVINGS_MESSAGES } from "../messages";

export type DialogAnswer = { ok: true } | { ok: false; message: string; correlationId?: string };

const SAVE_FAILED = "Não foi possível salvar. O que você digitou continua aqui.";

function textOf(answer: { message: string; correlationId?: string }): string {
  return answer.correlationId
    ? `${answer.message} Código: ${answer.correlationId}`
    : answer.message;
}

/** BR1.1: 1 to 40 characters after trimming. */
export function boxNameProblem(name: string): string | undefined {
  const length = [...name.trim()].length;
  return length >= 1 && length <= 40 ? undefined : SAVINGS_MESSAGES["name.invalid"];
}

/**
 * Intent 261214, U4 (FR6.5): every dialog of R13 is the common Sheet, one level up (`stackLevel`
 * 1, the layer they had before), with the refusal and the actions at its foot.
 */
function DialogSheet(props: {
  title: string;
  testId: string;
  onClose: () => void;
  returnFocus?: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <Sheet
      title={props.title}
      open
      onOpenChange={(open) => (open ? undefined : props.onClose())}
      stackLevel={1}
      returnFocus={props.returnFocus}
      testId={props.testId}
      footer={<div className="flex flex-col gap-3">{props.footer}</div>}
    >
      {props.children}
    </Sheet>
  );
}

/** The submit frame of every dialog: one send at a time, the text of a refusal, and the close. */
function useSend(onDone: () => void) {
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  async function send(work: () => Promise<DialogAnswer>) {
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      const answer = await work();
      if (answer.ok) onDone();
      else setError(textOf(answer));
    } catch {
      setError(SAVE_FAILED);
    } finally {
      setSending(false);
    }
  }
  return { error, setError, sending, send };
}

function Actions({
  sending,
  testId,
  formId,
}: {
  sending: boolean;
  testId: string;
  formId: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Button
        type="submit"
        form={formId}
        variant="accent"
        block
        disabled={sending}
        data-testid={`${testId}-save`}
      >
        {sending ? "Salvando…" : "Salvar"}
      </Button>
      <Dialog.Close asChild>
        <Button type="button" variant="ghost" block data-testid={`${testId}-cancel`}>
          Cancelar
        </Button>
      </Dialog.Close>
    </div>
  );
}

function ErrorText({ error, testId }: { error: string | null; testId: string }) {
  return error ? (
    <p role="alert" className="type-label text-destructive" data-testid={`${testId}-error`}>
      {error}
    </p>
  ) : null;
}

export interface BoxDialogProps {
  /** Rename: the current name; create: nothing, and the field "Quanto ela já tem". */
  initialName?: string;
  save: (input: { name: string; initialValue?: string }) => Promise<DialogAnswer>;
  onSaved: () => void;
  onClose: () => void;
  returnFocus?: () => void;
}

/** F2, F7: "Nova caixinha" with "Quanto ela já tem" (BR1.2), or "Renomear caixinha" (BR1.1). */
export function BoxDialog(props: BoxDialogProps) {
  const creating = props.initialName === undefined;
  const [name, setName] = useState(props.initialName ?? "");
  const [nameError, setNameError] = useState<string | undefined>();
  const [initial, setInitial] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const formId = useId();
  const { error, sending, send } = useSend(() => {
    props.onSaved();
    props.onClose();
  });

  return (
    <DialogSheet
      title={creating ? "Nova caixinha" : "Renomear caixinha"}
      testId="savings-box-dialog"
      onClose={props.onClose}
      returnFocus={props.returnFocus}
      footer={
        <>
          <ErrorText error={error} testId="savings-box-dialog" />
          <Actions sending={sending} testId="savings-box" formId={formId} />
        </>
      }
    >
      <form
        id={formId}
        ref={formRef}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const problem = boxNameProblem(name);
          setNameError(problem);
          if (problem) return;
          void send(() =>
            props.save(
              creating ? { name: name.trim(), initialValue: initial } : { name: name.trim() },
            ),
          );
        }}
      >
        <TextField
          label="Nome"
          value={name}
          maxLength={60}
          autoComplete="off"
          data-testid="savings-box-name"
          error={nameError}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => setNameError(boxNameProblem(name))}
        />
        {creating ? (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="savings-initial" className="type-label text-foreground">
              Quanto ela já tem
            </label>
            <AmountField
              id="savings-initial"
              label="Quanto ela já tem, em reais"
              value={initial}
              onValueChange={(text) => setInitial(text)}
              onEnter={() => formRef.current?.requestSubmit()}
            />
          </div>
        ) : null}
      </form>
    </DialogSheet>
  );
}

export interface MovementDialogProps {
  kind: "invest" | "redeem";
  boxName: string;
  /** "YYYY-MM-DD" of today in São Paulo: the default and the last date (BR1.9). */
  today: string;
  /** The first month of her balance: the first date allowed (BR1.9). */
  startMonth: string;
  /** BR1.5: the closing balance of each month from the start. */
  closings: Record<string, number>;
  save: (input: {
    amount: string;
    occurredOn: string;
    idempotencyKey: string;
  }) => Promise<DialogAnswer>;
  onSaved: () => void;
  onClose: () => void;
  returnFocus?: () => void;
  /** Injected by the tests. */
  newKey?: () => string;
}

/** F3, F4: "Aplicar" and "Resgatar", with the amount and the date. */
export function MovementDialog(props: MovementDialogProps) {
  const [key] = useState(() => (props.newKey ?? (() => crypto.randomUUID()))());
  const [amount, setAmount] = useState("");
  const [cents, setCents] = useState(0);
  const [date, setDate] = useState(props.today);
  const formRef = useRef<HTMLFormElement>(null);
  const formId = useId();
  const { error, setError, sending, send } = useSend(() => {
    props.onSaved();
    props.onClose();
  });
  const investing = props.kind === "invest";
  const month = date.slice(0, 7);
  const closing = props.closings[month];
  const negative =
    investing && cents > 0 && closing !== undefined ? negativeAfterInvest(closing, cents) : null;

  return (
    <DialogSheet
      title={`${investing ? "Aplicar em" : "Resgatar de"} ${props.boxName}`}
      testId="savings-movement-dialog"
      onClose={props.onClose}
      returnFocus={props.returnFocus}
      footer={
        <>
          <ErrorText error={error} testId="savings-movement" />
          <Actions sending={sending} testId="savings-movement" formId={formId} />
        </>
      }
    >
      <form
        id={formId}
        ref={formRef}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (cents <= 0) {
            setError(SAVINGS_MESSAGES["amount.invalid"] ?? null);
            return;
          }
          void send(() => props.save({ amount, occurredOn: date, idempotencyKey: key }));
        }}
      >
        <AmountField
          id="savings-movement-amount"
          label={investing ? "Valor da aplicação em reais" : "Valor do resgate em reais"}
          value={amount}
          onValueChange={(text, value) => {
            setAmount(text);
            setCents(value);
          }}
          onEnter={() => formRef.current?.requestSubmit()}
        />
        <label
          className="flex flex-col gap-1.5 type-label text-foreground"
          htmlFor="savings-movement-date"
        >
          Data
          <input
            id="savings-movement-date"
            type="date"
            min={`${props.startMonth}-01`}
            max={props.today}
            value={date}
            data-testid="savings-movement-date"
            onChange={(event) => setDate(event.target.value)}
            className="min-h-11 rounded-field border-[1.5px] border-input bg-card px-4 type-body text-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground"
          />
        </label>
        <p
          role="status"
          className="type-label text-destructive"
          data-testid="savings-negative-notice"
        >
          {negative !== null ? negativeBalanceNotice(monthWord(month), formatBRL(negative)) : ""}
        </p>
      </form>
    </DialogSheet>
  );
}

export interface UpdateValueDialogProps {
  boxName: string;
  currentValueCents: number;
  save: (input: { value: string }) => Promise<DialogAnswer>;
  onSaved: () => void;
  onClose: () => void;
  returnFocus?: () => void;
}

/** F5 (BR1.7): the value of now, for example with the yield; no balance changes. */
export function UpdateValueDialog(props: UpdateValueDialogProps) {
  const [value, setValue] = useState(() => formatAmountInput(props.currentValueCents));
  const formRef = useRef<HTMLFormElement>(null);
  const formId = useId();
  const { error, sending, send } = useSend(() => {
    props.onSaved();
    props.onClose();
  });
  return (
    <DialogSheet
      title={`Atualizar valor de ${props.boxName}`}
      testId="savings-value-dialog"
      onClose={props.onClose}
      returnFocus={props.returnFocus}
      footer={
        <>
          <ErrorText error={error} testId="savings-value" />
          <Actions sending={sending} testId="savings-value" formId={formId} />
        </>
      }
    >
      <form
        id={formId}
        ref={formRef}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void send(() => props.save({ value }));
        }}
      >
        <p className="type-body text-muted-foreground">
          Informe quanto a caixinha tem agora. O saldo do mês não muda.
        </p>
        <AmountField
          id="savings-value"
          label="Valor de agora em reais"
          value={value}
          onValueChange={(text) => setValue(text)}
          onEnter={() => formRef.current?.requestSubmit()}
        />
      </form>
    </DialogSheet>
  );
}
