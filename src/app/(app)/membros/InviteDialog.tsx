"use client";

// "Convidar alguém" (F4, BR10.1): the email of the person, validated when leaving the field.
// A failure keeps what was typed and says how to try again (NFR9.15); the button stays disabled
// while sending.
import { Dialog } from "radix-ui";
import { useState } from "react";
import { validateInvitedEmail } from "@/organizers/domain/invitation";
import { Button } from "@/ui-kit/Button/Button";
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
    <Dialog.Root open onOpenChange={(open) => (open ? undefined : onClose())}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/40" />
        <Dialog.Content
          data-testid="invite-dialog"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocus();
          }}
          className="sheet-fit fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-[480px] rounded-t-lg bg-card p-6 shadow-card md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:rounded-lg"
        >
          <form
            noValidate
            className="flex flex-col gap-6"
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
          >
            <Dialog.Title className="text-lg leading-[26px] font-semibold">
              Convidar alguém
            </Dialog.Title>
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
            <div className="flex flex-col gap-2">
              <Button type="submit" block disabled={sending} data-testid="invite-send">
                {sending ? "Enviando…" : "Enviar convite"}
              </Button>
              <Button variant="ghost" block onClick={onClose} data-testid="invite-cancel">
                Cancelar
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
