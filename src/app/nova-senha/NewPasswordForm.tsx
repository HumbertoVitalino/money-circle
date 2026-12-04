"use client";

// "Criar nova senha" (F4.4; BR1.2, BR21.11): a valid password replaces the old one, the other
// devices are signed out and this one stays connected.
import Link from "next/link";
import { useActionState, useState, type FormEvent, useTransition } from "react";
import { validatePassword } from "@/account/domain/registration";
import { Button } from "@/ui-kit/Button/Button";
import { TextField } from "@/ui-kit/TextField/TextField";
import { fieldMessage } from "../(auth)/messages";
import type { NewPasswordState } from "./new-password";

export type SavePasswordAction = (
  previous: NewPasswordState,
  form: FormData,
) => Promise<NewPasswordState>;

export function NewPasswordForm({ saveAction }: { saveAction: SavePasswordAction }) {
  const [state, dispatch] = useActionState(saveAction, { status: "idle" } as NewPasswordState);
  const [pending, startTransition] = useTransition();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | undefined>();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validatePassword(password);
    if (problem) {
      setError(fieldMessage(problem.reason));
      return;
    }
    const form = new FormData();
    form.set("password", password);
    startTransition(() => dispatch(form));
  }

  return (
    <form
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4"
      aria-labelledby="new-password-title"
      data-testid="new-password-form"
    >
      <h1 id="new-password-title" className="text-lg leading-[26px] font-semibold">
        Criar nova senha
      </h1>
      <TextField
        label="Nova senha"
        name="password"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => {
          setPassword(event.target.value);
          setError(undefined);
        }}
        onBlur={() => setError(fieldMessage(validatePassword(password)?.reason))}
        hint="Pelo menos 8 caracteres, com letras e números"
        error={error ?? state.fieldErrors?.password}
        data-testid="new-password"
      />
      {state.message ? (
        <p
          role="alert"
          className="text-sm font-medium text-destructive"
          data-testid="new-password-message"
        >
          {state.message}
        </p>
      ) : null}
      {state.status === "unauthenticated" ? (
        <Link
          href="/entrar"
          className="self-start text-sm font-semibold text-primary underline-offset-4 hover:underline"
        >
          Entrar
        </Link>
      ) : null}
      <Button type="submit" block disabled={pending} data-testid="new-password-submit">
        {pending ? "Salvando…" : "Salvar"}
      </Button>
    </form>
  );
}
