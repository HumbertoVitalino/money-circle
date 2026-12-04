"use client";

// T1, "Entrar" (F3, US1.1): email and password. Wrong email or wrong password give the same
// answer (BR1.7); an unconfirmed email shows "Confirme seu email para entrar." with
// "Reenviar link" (BR1.5, AC1.1.2). What was typed stays after any failure (NFR9.1).
import Link from "next/link";
import { useActionState, useState, useTransition, type FormEvent } from "react";
import { validateEmail } from "@/account/domain/registration";
import { Button } from "@/ui-kit/Button/Button";
import { TextField } from "@/ui-kit/TextField/TextField";
import { type AuthAction, INITIAL_AUTH_STATE } from "../auth-state";
import { AUTH_MESSAGES, fieldMessage } from "../messages";
import { RECOVERY_PATH, rememberRecoveryEmail } from "../recovery-email";
import { ResendLink } from "../ResendLink";

export type LinkNotice = "invalido" | "indisponivel" | null;

export function SignInForm({
  signInAction,
  resendAction,
  linkNotice = null,
  notice = null,
}: {
  signInAction: AuthAction;
  resendAction: AuthAction;
  linkNotice?: LinkNotice;
  /** U7: "Sua conta foi excluída.", "Nada foi guardado.", session ended or Google failed. */
  notice?: string | null;
}) {
  const [state, dispatch] = useActionState(signInAction, INITIAL_AUTH_STATE);
  const [pending, startTransition] = useTransition();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData();
    form.set("email", email);
    form.set("password", password);
    startTransition(() => dispatch(form));
  }

  const showResend = state.status === "unconfirmed" || linkNotice === "invalido";

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4"
      aria-labelledby="signin-title"
      data-testid="signin-form"
    >
      <h1 id="signin-title" className="text-lg leading-[26px] font-semibold">
        Entrar
      </h1>
      {linkNotice ? (
        <p
          role="alert"
          className="rounded-md bg-accent px-4 py-3 text-sm text-accent-foreground"
          data-testid="link-notice"
        >
          {linkNotice === "invalido"
            ? AUTH_MESSAGES.linkInvalid
            : "Não foi possível confirmar agora. Tente de novo em alguns minutos."}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="rounded-md bg-accent px-4 py-3 text-sm text-accent-foreground"
          data-testid="signin-notice"
        >
          {notice}
        </p>
      ) : null}
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          setEmailError(undefined);
        }}
        onBlur={() => setEmailError(fieldMessage(validateEmail(email)?.reason))}
        error={emailError ?? state.fieldErrors?.email}
        data-testid="signin-email"
      />
      <TextField
        label="Senha"
        name="password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={state.fieldErrors?.password}
        data-testid="signin-password"
      />
      {state.message ? (
        <p
          role="alert"
          className="text-sm font-medium text-destructive"
          data-testid="signin-message"
        >
          {state.message}
        </p>
      ) : null}
      {showResend ? <ResendLink email={email} resendAction={resendAction} /> : null}
      <Button type="submit" block disabled={pending} data-testid="signin-submit">
        {pending ? "Entrando…" : "Entrar"}
      </Button>
      {/* U7 (F4.1, BR21.20): the typed email goes to T2 through this tab's storage, never the URL. */}
      <Link
        href={RECOVERY_PATH}
        onClick={() => rememberRecoveryEmail(email)}
        className="self-start text-sm font-semibold text-primary underline-offset-4 hover:underline"
        data-testid="forgot-password"
      >
        Esqueci minha senha
      </Link>
      <p className="text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link
          href="/criar-conta"
          className="font-semibold text-primary underline-offset-4 hover:underline"
          data-testid="go-sign-up"
        >
          Criar conta
        </Link>
      </p>
    </form>
  );
}

/** U7 (F2, BR21.6): a POST, so the proxy checks the origin before the PKCE flow starts. */
export function GoogleSignIn() {
  return (
    <form method="post" action="/auth/google" className="mt-4" data-testid="google-form">
      <Button type="submit" variant="outline" block data-testid="google-sign-in">
        Entrar com Google
      </Button>
    </form>
  );
}
