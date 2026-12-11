"use client";

// The dialogs of R14 (intent 261206, U7: F1, F2 and the rename of F7). Each keeps what was typed
// until it saves: a refusal shows its text in the dialog, tied to the form, and nothing is lost.
// The recharge creates its idempotency key when the dialog opens, so a second tap or a retry never
// records twice (F2.2); its date starts today and never goes to the future (BR1.3).
import { Dialog } from "radix-ui";
import { type ReactNode, useRef, useState } from "react";
import type { BenefitKindV1 } from "@/benefits/contracts/benefits-port.v1";
import { kindLabel, MAX_BENEFIT_NAME_LENGTH } from "@/benefits/domain/benefit";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { TextField } from "@/ui-kit/TextField/TextField";
import { BENEFITS_MESSAGES } from "../messages";

export type DialogAnswer = { ok: true } | { ok: false; message: string; correlationId?: string };

const SAVE_FAILED = "Não foi possível salvar. O que você digitou continua aqui.";

function textOf(answer: { message: string; correlationId?: string }): string {
  return answer.correlationId
    ? `${answer.message} Código: ${answer.correlationId}`
    : answer.message;
}

/** BR1.1: 1 to 40 characters after trimming. */
export function benefitNameProblem(name: string): string | undefined {
  const length = [...name.trim()].length;
  return length >= 1 && length <= MAX_BENEFIT_NAME_LENGTH
    ? undefined
    : BENEFITS_MESSAGES["name.invalid"];
}

function Sheet(props: {
  title: string;
  testId: string;
  onClose: () => void;
  returnFocus?: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open onOpenChange={(open) => (open ? undefined : props.onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/40" />
        <Dialog.Content
          data-testid={props.testId}
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            if (props.returnFocus) {
              event.preventDefault();
              props.returnFocus();
            }
          }}
          className="sheet-fit fixed inset-x-0 bottom-0 z-[70] mx-auto w-full max-w-[480px] rounded-t-lg bg-card p-6 shadow-card md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-lg"
        >
          <Dialog.Title className="pb-6 text-lg leading-[26px] font-semibold">
            {props.title}
          </Dialog.Title>
          {props.children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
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

function Actions({ sending, testId }: { sending: boolean; testId: string }) {
  return (
    <div className="flex flex-col gap-2">
      <Button type="submit" block disabled={sending} data-testid={`${testId}-save`}>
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
    <p
      role="alert"
      className="text-sm font-medium text-destructive"
      data-testid={`${testId}-error`}
    >
      {error}
    </p>
  ) : null;
}

export interface BenefitDialogProps {
  /** Create: the kinds she has no active benefit of (BR1.1); rename: absent. */
  kinds?: readonly BenefitKindV1[];
  /** Rename: the current name. */
  initialName?: string;
  save: (input: { kind: BenefitKindV1; name: string }) => Promise<DialogAnswer>;
  onSaved: () => void;
  onClose: () => void;
  returnFocus?: () => void;
}

/** F1 "Cadastrar benefício" (only the kinds not active, the name from the kind) or "Renomear". */
export function BenefitDialog(props: BenefitDialogProps) {
  const creating = props.initialName === undefined;
  const kinds = props.kinds ?? [];
  const [kind, setKind] = useState<BenefitKindV1>(kinds[0] ?? "vr");
  const [name, setName] = useState(props.initialName ?? kindLabel(kinds[0] ?? "vr"));
  const [nameTouched, setNameTouched] = useState(!creating);
  const [nameError, setNameError] = useState<string | undefined>();
  const { error, sending, send } = useSend(() => {
    props.onSaved();
    props.onClose();
  });

  return (
    <Sheet
      title={creating ? "Cadastrar benefício" : "Renomear benefício"}
      testId="benefit-dialog"
      onClose={props.onClose}
      returnFocus={props.returnFocus}
    >
      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const problem = benefitNameProblem(name);
          setNameError(problem);
          if (problem) return;
          void send(() => props.save({ kind, name: name.trim() }));
        }}
      >
        {creating ? (
          <fieldset className="flex flex-col gap-2">
            <legend className="pb-1 text-[13px] font-medium">Tipo</legend>
            {kinds.map((option) => (
              <label key={option} className="flex min-h-11 items-center gap-3 text-[15px]">
                <input
                  type="radio"
                  name="benefit-kind"
                  value={option}
                  checked={kind === option}
                  data-testid={`benefit-kind-${option}`}
                  className="size-5 accent-primary"
                  onChange={() => {
                    setKind(option);
                    // F1.2: the name comes from the kind until she types another one.
                    if (!nameTouched) setName(kindLabel(option));
                  }}
                />
                {kindLabel(option)}
              </label>
            ))}
          </fieldset>
        ) : null}
        <TextField
          label="Nome"
          value={name}
          maxLength={60}
          autoComplete="off"
          data-testid="benefit-name"
          error={nameError}
          onChange={(event) => {
            setNameTouched(true);
            setName(event.target.value);
          }}
          onBlur={() => setNameError(benefitNameProblem(name))}
        />
        <ErrorText error={error} testId="benefit-dialog" />
        <Actions sending={sending} testId="benefit" />
      </form>
    </Sheet>
  );
}

export interface RechargeDialogProps {
  benefitName: string;
  /** "YYYY-MM-DD" of today in São Paulo: the default and the last date (BR1.3). */
  today: string;
  save: (input: {
    amount: string;
    rechargedOn: string;
    idempotencyKey: string;
  }) => Promise<DialogAnswer>;
  onSaved: () => void;
  onClose: () => void;
  returnFocus?: () => void;
  /** Injected by the tests. */
  newKey?: () => string;
}

/** F2: "Registrar recarga", with the amount and the date. */
export function RechargeDialog(props: RechargeDialogProps) {
  const [key] = useState(() => (props.newKey ?? (() => crypto.randomUUID()))());
  const [amount, setAmount] = useState("");
  const [cents, setCents] = useState(0);
  const [date, setDate] = useState(props.today);
  const formRef = useRef<HTMLFormElement>(null);
  const { error, setError, sending, send } = useSend(() => {
    props.onSaved();
    props.onClose();
  });

  return (
    <Sheet
      title={`Registrar recarga no ${props.benefitName}`}
      testId="benefit-recharge-dialog"
      onClose={props.onClose}
      returnFocus={props.returnFocus}
    >
      <form
        ref={formRef}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (cents <= 0) {
            setError(BENEFITS_MESSAGES["amount.invalid"] ?? null);
            return;
          }
          if (date > props.today) {
            setError(BENEFITS_MESSAGES["date.future"] ?? null);
            return;
          }
          void send(() => props.save({ amount, rechargedOn: date, idempotencyKey: key }));
        }}
      >
        <AmountField
          id="benefit-recharge-amount"
          label="Valor da recarga em reais"
          value={amount}
          onValueChange={(text, value) => {
            setAmount(text);
            setCents(value);
          }}
          onEnter={() => formRef.current?.requestSubmit()}
        />
        <label className="flex flex-col gap-1 text-sm font-medium" htmlFor="benefit-recharge-date">
          Data
          <input
            id="benefit-recharge-date"
            type="date"
            max={props.today}
            value={date}
            data-testid="benefit-recharge-date"
            onChange={(event) => setDate(event.target.value)}
            className="min-h-11 rounded-md border border-input bg-background px-3 text-[15px]"
          />
        </label>
        <ErrorText error={error} testId="benefit-recharge" />
        <Actions sending={sending} testId="benefit-recharge" />
      </form>
    </Sheet>
  );
}
