"use client";

// The dialogs of R14 (intent 261206, U7: F1, F2 and the rename of F7). Each keeps what was typed
// until it saves: a refusal shows its text in the dialog, tied to the form, and nothing is lost.
// The recharge creates its idempotency key when the dialog opens, so a second tap or a retry never
// records twice (F2.2); its date starts today and never goes to the future (BR1.3).
import { Dialog } from "radix-ui";
import { type ReactNode, useId, useRef, useState } from "react";
import type { BenefitKindV1 } from "@/benefits/contracts/benefits-port.v1";
import { kindLabel, MAX_BENEFIT_NAME_LENGTH } from "@/benefits/domain/benefit";
import { AmountField } from "@/ui-kit/AmountField/AmountField";
import { Button } from "@/ui-kit/Button/Button";
import { Sheet } from "@/ui-kit/Sheet/Sheet";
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

/**
 * Intent 261214, U4 (FR6.5): every dialog of R14 is the common Sheet, one level up (`stackLevel`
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
  const formId = useId();
  const [kind, setKind] = useState<BenefitKindV1>(kinds[0] ?? "vr");
  const [name, setName] = useState(props.initialName ?? kindLabel(kinds[0] ?? "vr"));
  const [nameTouched, setNameTouched] = useState(!creating);
  const [nameError, setNameError] = useState<string | undefined>();
  const { error, sending, send } = useSend(() => {
    props.onSaved();
    props.onClose();
  });

  return (
    <DialogSheet
      title={creating ? "Cadastrar benefício" : "Renomear benefício"}
      testId="benefit-dialog"
      onClose={props.onClose}
      returnFocus={props.returnFocus}
      footer={
        <>
          <ErrorText error={error} testId="benefit-dialog" />
          <Actions sending={sending} testId="benefit" formId={formId} />
        </>
      }
    >
      <form
        id={formId}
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
            <legend className="pb-1 type-label text-foreground">Tipo</legend>
            {kinds.map((option) => (
              <label key={option} className="flex min-h-11 items-center gap-3 type-body">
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
      </form>
    </DialogSheet>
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
  const formId = useId();
  const { error, setError, sending, send } = useSend(() => {
    props.onSaved();
    props.onClose();
  });

  return (
    <DialogSheet
      title={`Registrar recarga no ${props.benefitName}`}
      testId="benefit-recharge-dialog"
      onClose={props.onClose}
      returnFocus={props.returnFocus}
      footer={
        <>
          <ErrorText error={error} testId="benefit-recharge" />
          <Actions sending={sending} testId="benefit-recharge" formId={formId} />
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
        <label
          className="flex flex-col gap-1.5 type-label text-foreground"
          htmlFor="benefit-recharge-date"
        >
          Data
          <input
            id="benefit-recharge-date"
            type="date"
            max={props.today}
            value={date}
            data-testid="benefit-recharge-date"
            onChange={(event) => setDate(event.target.value)}
            className="min-h-11 rounded-field border-[1.5px] border-input bg-card px-4 type-body text-foreground outline-none focus-visible:ring-2 focus-visible:ring-foreground"
          />
        </label>
      </form>
    </DialogSheet>
  );
}
