"use client";

// The result of sending an invitation (intent 261220; FR3.2 to FR3.6): to whom it went, and
// "Compartilhar link". The link exists only in this answer. When the email failed, sharing is the
// main action, since it is the way the invitation still arrives. The result takes the focus, so a
// screen reader says it in place of the form that left.
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/ui-kit/Button/Button";
import { FIELD_CONTROL } from "@/ui-kit/TextField/TextField";
import { ORGANIZER_TEXTS } from "../messages";
import type { InviteAnswer } from "../organizer-handlers";
import { shareInvitation, type ShareOutcome } from "./share-invitation";

export function InviteSent({ answer }: { answer: InviteAnswer }) {
  const [outcome, setOutcome] = useState<ShareOutcome | null>(null);
  const [sharing, setSharing] = useState(false);
  const resultRef = useRef<HTMLParagraphElement>(null);
  const linkId = useId();

  useEffect(() => resultRef.current?.focus(), []);

  async function share() {
    if (sharing) return;
    setSharing(true);
    try {
      setOutcome(await shareInvitation(answer));
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="flex flex-col gap-4" data-testid="invite-result">
      <div className="flex flex-col gap-2">
        <p
          ref={resultRef}
          tabIndex={-1}
          className="type-body font-bold break-words outline-none"
          data-testid="invite-sent"
        >
          {answer.emailSent
            ? ORGANIZER_TEXTS.inviteSent(answer.email)
            : ORGANIZER_TEXTS.inviteEmailFailedShare}
        </p>
        <p className="type-body break-words text-muted-foreground" data-testid="invite-result-hint">
          {answer.emailSent ? `${ORGANIZER_TEXTS.inviteShareHint} ` : null}
          {ORGANIZER_TEXTS.inviteEnterWith(answer.email)}
        </p>
        {answer.resent ? (
          <p className="type-body text-muted-foreground" data-testid="invite-old-link">
            {ORGANIZER_TEXTS.inviteOldLink}
          </p>
        ) : null}
      </div>
      <Button
        variant={answer.emailSent ? "outline" : "accent"}
        size="lg"
        block
        aria-disabled={sharing || undefined}
        data-testid="invite-share"
        onClick={() => void share()}
      >
        Compartilhar link
      </Button>
      <p
        role="status"
        className="type-label text-foreground empty:hidden"
        data-testid="share-status"
      >
        {outcome === "copied" ? ORGANIZER_TEXTS.inviteCopied : null}
      </p>
      {outcome === "manual" ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={linkId} className="type-label text-foreground">
            Copie este link e mande para a pessoa
          </label>
          <input
            id={linkId}
            readOnly
            value={answer.shareUrl}
            className={FIELD_CONTROL}
            data-testid="invite-link"
            onFocus={(event) => event.target.select()}
          />
        </div>
      ) : null}
    </div>
  );
}
