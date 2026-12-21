"use client";

// The email of an invitation (F4, BR10.1; intent 261220, FR3.1): what happens before sending it,
// and the field. A failure keeps what was typed and says how to try again (NFR9.15). The same form
// serves the sheet "Convidar alguém" (Membros and Lançamentos) and the guided step, so the button
// that sends it is apart and belongs to whoever shows it.
import { useState } from "react";
import { INVITATION_TTL_DAYS, validateInvitedEmail } from "@/organizers/domain/invitation";
import { Button } from "@/ui-kit/Button/Button";
import { TextField } from "@/ui-kit/TextField/TextField";
import type { ActionResult } from "../app-handlers";
import { APP_MESSAGES, organizerMessage } from "../messages";
import type { InviteAnswer } from "../organizer-handlers";

export type InviteCall = (email: string) => Promise<ActionResult<InviteAnswer>>;

function problemOf(email: string): string | undefined {
  const result = validateInvitedEmail(email);
  return result.ok ? undefined : organizerMessage(result.error.reason);
}

export interface InviteFormState {
  email: string;
  error: string | undefined;
  sending: boolean;
  type: (email: string) => void;
  check: () => void;
  submit: () => Promise<void>;
}

export function useInviteForm(
  invite: InviteCall,
  onSent: (answer: InviteAnswer) => void,
): InviteFormState {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [sending, setSending] = useState(false);

  async function submit() {
    if (sending) return;
    const problem = problemOf(email);
    if (problem) {
      setError(problem);
      return;
    }
    setSending(true);
    setError(undefined);
    try {
      const result = await invite(email);
      if (result.ok) {
        onSent(result.value);
        return;
      }
      setError(
        result.correlationId ? `${result.message} Código: ${result.correlationId}` : result.message,
      );
    } catch {
      setError(APP_MESSAGES.unexpected);
    } finally {
      setSending(false);
    }
  }

  return {
    email,
    error,
    sending,
    type(next) {
      setEmail(next);
      setError(undefined);
    },
    check() {
      const problem = problemOf(email);
      if (problem) setError(problem);
    },
    submit,
  };
}

/** FR3.1: what is going to happen, said before sending. */
export const INVITE_EXPLANATION = `A pessoa recebe um email com o convite e precisa entrar com esse mesmo email. O convite vale por ${INVITATION_TTL_DAYS} dias.`;

export function InviteForm({
  formId,
  form,
  checkOnBlur = true,
}: {
  formId: string;
  form: InviteFormState;
  /** Off where a message under the field would move the button being tapped. */
  checkOnBlur?: boolean;
}) {
  return (
    <form
      id={formId}
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void form.submit();
      }}
    >
      <p className="type-body text-muted-foreground" data-testid="invite-explanation">
        {INVITE_EXPLANATION}
      </p>
      <TextField
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="off"
        value={form.email}
        error={form.error}
        data-testid="invite-email-input"
        onChange={(event) => form.type(event.target.value)}
        onBlur={checkOnBlur ? form.check : undefined}
      />
    </form>
  );
}

export function InviteSendButton({ formId, sending }: { formId: string; sending: boolean }) {
  return (
    <Button
      type="submit"
      form={formId}
      variant="accent"
      size="lg"
      block
      disabled={sending}
      data-testid="invite-send"
    >
      {sending ? "Enviando…" : "Enviar convite"}
    </Button>
  );
}
