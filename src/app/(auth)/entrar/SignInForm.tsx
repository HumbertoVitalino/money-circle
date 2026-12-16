"use client";

// T1, "Entrar" (F3, US1.1): email and password. Wrong email or wrong password give the same
// answer (BR1.7); an unconfirmed email shows "Confirme seu email para entrar." with
// "Reenviar link" (BR1.5, AC1.1.2). What was typed stays after any failure (NFR9.1). Intent 261214,
// U4 (mockups.md "Entrar e criar conta"): "Entrar" is the apricot action, "Entrar com Google" comes
// right below it as an outline, and "Esqueci minha senha" and "Criar conta" are text. Google is a
// form of its own and a form cannot hold another one, so the two links come after both.
import Link from "next/link";
import { useActionState, useState, useTransition, type FormEvent } from "react";
import { validateEmail } from "@/account/domain/registration";
import { Button, INLINE_LINK, TEXT_ACTION } from "@/ui-kit/Button/Button";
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
    <div className="flex flex-col gap-3">
      <form
        noValidate
        onSubmit={submit}
        className="flex flex-col gap-4"
        aria-labelledby="signin-title"
        data-testid="signin-form"
      >
        <h1 id="signin-title" className="type-section">
          Entrar
        </h1>
        {linkNotice ? (
          <p
            role="alert"
            className="rounded-field bg-muted px-4 py-3 text-sm text-foreground"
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
            className="rounded-field bg-muted px-4 py-3 text-sm text-foreground"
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
        <Button
          type="submit"
          variant="accent"
          size="lg"
          block
          disabled={pending}
          data-testid="signin-submit"
        >
          {pending ? "Entrando…" : "Entrar"}
        </Button>
      </form>
      <GoogleSignIn />
      {/* U7 (F4.1, BR21.20): the typed email goes to T2 through this tab's storage, never the URL. */}
      <Link
        href={RECOVERY_PATH}
        onClick={() => rememberRecoveryEmail(email)}
        className={TEXT_ACTION}
        data-testid="forgot-password"
      >
        Esqueci minha senha
      </Link>
      <p className="text-center text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link href="/criar-conta" className={INLINE_LINK} data-testid="go-sign-up">
          Criar conta
        </Link>
      </p>
    </div>
  );
}

/** U7 (F2, BR21.6): a POST, so the proxy checks the origin before the PKCE flow starts. */
export function GoogleSignIn() {
  return (
    <form method="post" action="/auth/google" data-testid="google-form">
      <Button type="submit" size="lg" block data-testid="google-sign-in">
        Entrar com Google
      </Button>
    </form>
  );
}
