"use client";

// "Reenviar link" (BR1.5, BR1.6): asks the server for a new confirmation email, at most one
// per email every 60 s (NFR3.7).
import { useActionState, useTransition } from "react";
import { Button } from "@/ui-kit/Button/Button";
import { type AuthAction, INITIAL_AUTH_STATE } from "./auth-state";

export function ResendLink({ email, resendAction }: { email: string; resendAction: AuthAction }) {
  const [state, dispatch] = useActionState(resendAction, INITIAL_AUTH_STATE);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <Button
        size="lg"
        block
        disabled={pending}
        data-testid="resend-link"
        onClick={() => {
          const form = new FormData();
          form.set("email", email);
          startTransition(() => dispatch(form));
        }}
      >
        {pending ? "Enviando…" : "Reenviar link"}
      </Button>
      {state.message || state.fieldErrors?.email ? (
        <p role="status" className="text-sm text-muted-foreground" data-testid="resend-message">
          {state.message ?? state.fieldErrors?.email}
        </p>
      ) : null}
    </div>
  );
}
