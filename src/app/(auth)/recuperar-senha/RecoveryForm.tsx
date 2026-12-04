"use client";

// T2 "Recuperar senha" (F4; BR21.9, BR21.20): the email typed on T1 comes already filled, through
// this tab's storage. "Enviar link" always shows the same answer, whether the account exists.
import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { validateEmail } from "@/account/domain/registration";
import { Button } from "@/ui-kit/Button/Button";
import { TextField } from "@/ui-kit/TextField/TextField";
import { fieldMessage } from "../messages";
import { takeRecoveryEmail } from "../recovery-email";
import type { RecoveryFormState } from "./recovery-handlers";

export type RecoveryAction = (
  previous: RecoveryFormState,
  form: FormData,
) => Promise<RecoveryFormState>;

const INITIAL: RecoveryFormState = { status: "idle", values: { email: "" } };

export function RecoveryForm({ requestAction }: { requestAction: RecoveryAction }) {
  const [state, dispatch] = useActionState(requestAction, INITIAL);
  const [pending, startTransition] = useTransition();
  const emailRef = useRef<HTMLInputElement>(null);
  const [emailError, setEmailError] = useState<string | undefined>();

  // The remembered email lives only in this tab's storage, so it is written into the field after
  // hydration (the server never sees it). The field is uncontrolled: no state update here.
  useEffect(() => {
    const remembered = takeRecoveryEmail();
    if (remembered && emailRef.current && !emailRef.current.value) {
      emailRef.current.value = remembered;
    }
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = emailRef.current?.value ?? "";
    const problem = validateEmail(email);
    if (problem) {
      setEmailError(fieldMessage(problem.reason));
      return;
    }
    const form = new FormData();
    form.set("email", email);
    startTransition(() => dispatch(form));
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4"
      aria-labelledby="recovery-title"
      data-testid="recovery-form"
    >
      <h1 id="recovery-title" className="text-lg leading-[26px] font-semibold">
        Recuperar senha
      </h1>
      <p className="text-[15px] leading-[22px] text-muted-foreground">
        Digite o email da sua conta. Enviamos um link para você criar uma nova senha.
      </p>
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        ref={emailRef}
        onChange={() => setEmailError(undefined)}
        onBlur={(event) => setEmailError(fieldMessage(validateEmail(event.target.value)?.reason))}
        error={emailError ?? state.fieldErrors?.email}
        data-testid="recovery-email"
      />
      {state.message ? (
        <p
          role={state.status === "sent" ? "status" : "alert"}
          className={
            state.status === "sent"
              ? "rounded-md bg-accent px-4 py-3 text-sm text-accent-foreground"
              : "text-sm font-medium text-destructive"
          }
          data-testid="recovery-message"
        >
          {state.message}
        </p>
      ) : null}
      <Button type="submit" block disabled={pending} data-testid="recovery-submit">
        {pending ? "Enviando…" : "Enviar link"}
      </Button>
      <Link
        href="/entrar"
        className="self-start text-sm font-semibold text-primary underline-offset-4 hover:underline"
      >
        Voltar para Entrar
      </Link>
    </form>
  );
}
