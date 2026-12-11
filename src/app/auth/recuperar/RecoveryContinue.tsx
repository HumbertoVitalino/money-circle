"use client";

// The page of the recovery link (F4.3; BR21.10): only "Continuar" spends the link, so an email
// scanner opening the address does not. "Este link já foi usado" and "Este link expirou" offer
// "Pedir outro link".
import Link from "next/link";
import { useActionState } from "react";
import { ACCOUNT_MESSAGES } from "@/app/account-messages";
import { Button } from "@/ui-kit/Button/Button";
import type { ContinueState } from "./actions";

export type ContinueAction = (previous: ContinueState, form: FormData) => Promise<ContinueState>;

const MESSAGES: Record<"used" | "expired" | "unavailable" | "forbidden", string> = {
  used: ACCOUNT_MESSAGES.linkUsed,
  expired: ACCOUNT_MESSAGES.linkExpired,
  unavailable: ACCOUNT_MESSAGES.unavailable,
  forbidden: ACCOUNT_MESSAGES.forbidden,
};

export function RecoveryContinue({
  tokenHash,
  continueAction,
}: {
  tokenHash: string;
  continueAction: ContinueAction;
}) {
  const [state, dispatch, pending] = useActionState(continueAction, { status: "idle" });
  const failure = "kind" in state ? state.kind : null;
  const ended = failure === "used" || failure === "expired";

  return (
    <section aria-labelledby="recovery-continue-title" className="flex flex-col gap-4">
      <h1 id="recovery-continue-title" className="text-lg leading-[26px] font-semibold">
        Criar nova senha
      </h1>
      {failure ? (
        <p
          role="alert"
          className="text-[15px] leading-[22px] font-medium"
          data-testid="recovery-link-message"
        >
          {MESSAGES[failure]}
        </p>
      ) : (
        <p className="text-[15px] leading-[22px] text-muted-foreground">
          Toque em Continuar para criar uma nova senha.
        </p>
      )}
      {ended ? (
        <Link
          href="/recuperar-senha"
          className="self-start text-sm font-semibold text-primary underline-offset-4 hover:underline"
          data-testid="recovery-ask-again"
        >
          Pedir outro link
        </Link>
      ) : (
        <form action={dispatch}>
          <input type="hidden" name="token_hash" value={tokenHash} />
          <Button type="submit" block disabled={pending} data-testid="recovery-continue">
            {pending ? "Abrindo…" : "Continuar"}
          </Button>
        </form>
      )}
    </section>
  );
}
