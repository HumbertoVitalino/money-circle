"use client";

// "Convidar alguém" (F4, BR10.1): the email of the person, validated when leaving the field.
// A failure keeps what was typed and says how to try again (NFR9.15); the button stays disabled
// while sending. Intent 261214, U4 (FR6.5): it is the common Sheet (`stackLevel` 0, the layer it
// had before), with "Enviar convite" at its foot.
import { useId, useState } from "react";
import { validateInvitedEmail } from "@/organizers/domain/invitation";
import { Button } from "@/ui-kit/Button/Button";
import { Sheet } from "@/ui-kit/Sheet/Sheet";
import { TextField } from "@/ui-kit/TextField/TextField";
import type { ActionResult } from "../app-handlers";
import type { InviteAnswer } from "../organizer-handlers";
import { APP_MESSAGES, organizerMessage } from "../messages";

export interface InviteDialogProps {
  invite: (email: string) => Promise<ActionResult<InviteAnswer>>;
  onInvited: (answer: InviteAnswer) => void;
  onClose: () => void;
  returnFocus: () => void;
}

function problemOf(email: string): string | undefined {
  const result = validateInvitedEmail(email);
  return result.ok ? undefined : organizerMessage(result.error.reason);
}

export function InviteDialog({ invite, onInvited, onClose, returnFocus }: InviteDialogProps) {
  const formId = useId();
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
        onInvited(result.value);
        onClose();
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

  return (
    <Sheet
      title="Convidar alguém"
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      stackLevel={0}
      returnFocus={returnFocus}
      testId="invite-dialog"
      footer={
        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            form={formId}
            variant="accent"
            block
            disabled={sending}
            data-testid="invite-send"
          >
            {sending ? "Enviando…" : "Enviar convite"}
          </Button>
          <Button variant="ghost" block onClick={onClose} data-testid="invite-cancel">
            Cancelar
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="off"
          value={email}
          error={error}
          data-testid="invite-email-input"
          onChange={(event) => {
            setEmail(event.target.value);
            setError(undefined);
          }}
          onBlur={() => {
            const problem = problemOf(email);
            if (problem) setError(problem);
          }}
        />
      </form>
    </Sheet>
  );
}
