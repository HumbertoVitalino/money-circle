"use client";

// "Convidar alguém" (F4, BR10.1): the email of the person and, once sent, the result with the link
// to share (intent 261220; FR2.3, FR3.1 to FR3.6). One sheet for Membros, for Lançamentos and for
// "Reenviar", which opens it already in the result. Intent 261214, U4 (FR6.5): it is the common
// Sheet (`stackLevel` 0), with the main action at its foot.
import { useId, useState } from "react";
import { Button } from "@/ui-kit/Button/Button";
import { Sheet } from "@/ui-kit/Sheet/Sheet";
import type { InviteAnswer } from "../organizer-handlers";
import { type InviteCall, InviteForm, InviteSendButton, useInviteForm } from "./InviteForm";
import { InviteSent } from "./InviteSent";

export interface InviteDialogProps {
  invite: InviteCall;
  /** Called once the invitation is made; the sheet stays open with the link to share. */
  onInvited: (answer: InviteAnswer) => void;
  onClose: () => void;
  returnFocus: () => void;
  /** "Cancelar", or "Agora não" when the app offers it right after creating (FR2.3). */
  cancelLabel?: string;
  /** "Reenviar" (FR3.6): opens in the result, with the new link. */
  sent?: InviteAnswer | null;
}

export function InviteDialog({
  invite,
  onInvited,
  onClose,
  returnFocus,
  cancelLabel = "Cancelar",
  sent = null,
}: InviteDialogProps) {
  const formId = useId();
  const [answer, setAnswer] = useState<InviteAnswer | null>(sent);
  const form = useInviteForm(invite, (result) => {
    setAnswer(result);
    onInvited(result);
  });

  return (
    <Sheet
      title={answer ? "Convite" : "Convidar alguém"}
      open
      onOpenChange={(open) => (open ? undefined : onClose())}
      stackLevel={0}
      returnFocus={returnFocus}
      testId="invite-dialog"
      footer={
        answer ? (
          <Button
            variant={answer.emailSent ? "accent" : "ghost"}
            size="lg"
            block
            onClick={onClose}
            data-testid="invite-done"
          >
            Pronto
          </Button>
        ) : (
          <div className="flex flex-col gap-2">
            <InviteSendButton formId={formId} sending={form.sending} />
            <Button variant="ghost" size="lg" block onClick={onClose} data-testid="invite-cancel">
              {cancelLabel}
            </Button>
          </div>
        )
      }
    >
      {answer ? <InviteSent answer={answer} /> : <InviteForm formId={formId} form={form} />}
    </Sheet>
  );
}
