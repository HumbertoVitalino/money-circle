"use client";

// T1, "Criar conta" (F1, US1.1): email, password and "Como você quer ser chamado?", validated
// when leaving each field (BR1.1–BR1.3). The answer never reveals whether the email already
// had an account (BR1.4). What was typed stays after any failure (NFR9.1). U7 (BR21.1, BR21.2):
// the acceptance box, whose links open the texts over the form.
import Link from "next/link";
import { useActionState, useState, useTransition, type FormEvent } from "react";
import {
  type RegistrationField,
  validateDisplayName,
  validateEmail,
  validatePassword,
} from "@/account/domain/registration";
import { Button } from "@/ui-kit/Button/Button";
import {
  type LegalDocumentView,
  PolicyAcceptance,
} from "@/ui-kit/PolicyAcceptance/PolicyAcceptance";
import { TextField } from "@/ui-kit/TextField/TextField";
import { type AuthAction, INITIAL_AUTH_STATE } from "../auth-state";
import { fieldMessage } from "../messages";
import { ResendLink } from "../ResendLink";

const VALIDATORS: Record<RegistrationField, (value: string) => { reason: string } | null> = {
  email: validateEmail,
  password: validatePassword,
  displayName: validateDisplayName,
};

export function SignUpForm({
  signUpAction,
  resendAction,
  policy,
  terms,
}: {
  signUpAction: AuthAction;
  resendAction: AuthAction;
  /** U7 (BR21.1): the current texts, opened over the form from the acceptance box. */
  policy: LegalDocumentView;
  terms: LegalDocumentView;
}) {
  const [state, dispatch] = useActionState(signUpAction, INITIAL_AUTH_STATE);
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState({ email: "", password: "", displayName: "" });
  const [accepted, setAccepted] = useState(false);
  const [acceptanceTouched, setAcceptanceTouched] = useState(false);
  const [blurErrors, setBlurErrors] = useState<Partial<Record<RegistrationField, string>>>({});

  function change(field: RegistrationField, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    if (blurErrors[field]) setBlurErrors((current) => ({ ...current, [field]: undefined }));
  }

  function blur(field: RegistrationField) {
    const problem = VALIDATORS[field](values[field]);
    setBlurErrors((current) => ({ ...current, [field]: fieldMessage(problem?.reason) }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData();
    form.set("email", values.email);
    form.set("password", values.password);
    form.set("displayName", values.displayName);
    // U7 (BR21.2): the server checks the box again; nothing is created without it.
    if (accepted) form.set("accepted", "on");
    setAcceptanceTouched(false);
    startTransition(() => dispatch(form));
  }

  if (state.status === "sent") {
    return (
      <section
        aria-labelledby="sent-title"
        className="flex flex-col gap-4"
        data-testid="signup-sent"
      >
        <h1 id="sent-title" className="text-lg leading-[26px] font-semibold">
          Confira seu email
        </h1>
        <p role="status" className="text-[15px] leading-[22px]">
          {state.message}
        </p>
        <ResendLink email={values.email} resendAction={resendAction} />
        <p className="text-sm text-muted-foreground">
          Já tem conta?{" "}
          <Link
            href="/entrar"
            className="font-semibold text-primary underline-offset-4 hover:underline"
            data-testid="go-sign-in"
          >
            Entrar
          </Link>
        </p>
      </section>
    );
  }

  const errors = {
    ...state.fieldErrors,
    ...Object.fromEntries(Object.entries(blurErrors).filter(([, v]) => v)),
  };

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4"
      aria-labelledby="signup-title"
      data-testid="signup-form"
    >
      <h1 id="signup-title" className="text-lg leading-[26px] font-semibold">
        Criar conta
      </h1>
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        value={values.email}
        onChange={(event) => change("email", event.target.value)}
        onBlur={() => blur("email")}
        error={errors.email}
        data-testid="signup-email"
      />
      <TextField
        label="Senha"
        name="password"
        type="password"
        autoComplete="new-password"
        value={values.password}
        onChange={(event) => change("password", event.target.value)}
        onBlur={() => blur("password")}
        hint="Pelo menos 8 caracteres, com letras e números"
        error={errors.password}
        data-testid="signup-password"
      />
      <TextField
        label="Como você quer ser chamado?"
        name="displayName"
        autoComplete="nickname"
        maxLength={80}
        value={values.displayName}
        onChange={(event) => change("displayName", event.target.value)}
        onBlur={() => blur("displayName")}
        error={errors.displayName}
        data-testid="signup-name"
      />
      <PolicyAcceptance
        checked={accepted}
        onChange={(checked) => {
          setAccepted(checked);
          setAcceptanceTouched(true);
        }}
        policy={policy}
        terms={terms}
        error={accepted || acceptanceTouched ? undefined : errors.accepted}
        testId="signup-acceptance"
      />
      {state.message ? (
        <p
          role="alert"
          className="text-sm font-medium text-destructive"
          data-testid="signup-message"
        >
          {state.message}
        </p>
      ) : null}
      <Button type="submit" block disabled={pending} data-testid="signup-submit">
        {pending ? "Criando…" : "Criar conta"}
      </Button>
      <p className="text-sm text-muted-foreground">
        Já tem conta?{" "}
        <Link
          href="/entrar"
          className="font-semibold text-primary underline-offset-4 hover:underline"
        >
          Entrar
        </Link>
      </p>
    </form>
  );
}
