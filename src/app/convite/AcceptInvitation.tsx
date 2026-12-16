"use client";

// F5 with a session (BR10.5): accepts the invitation of the cookie as soon as the screen opens,
// then opens the organizer. The accept is a Server Action (POST, origin checked), never the
// GET of the page. Another email, an expired or an invalid link show their notice.
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { APP_MESSAGES } from "@/app/(app)/messages";
import type { AcceptAnswer } from "./invite-handlers";
import { InvitationNotice } from "./InvitationNotice";

export function AcceptInvitation({ acceptAction }: { acceptAction: () => Promise<AcceptAnswer> }) {
  const router = useRouter();
  const [answer, setAnswer] = useState<AcceptAnswer | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    acceptAction()
      .then((result) => {
        if (result.outcome === "accepted") router.replace("/painel");
        else if (result.outcome === "unauthenticated") router.replace("/entrar");
        else setAnswer(result);
      })
      .catch(() => setAnswer({ outcome: "unexpected" }));
  }, [acceptAction, router]);

  if (!answer || answer.outcome === "accepted" || answer.outcome === "unauthenticated") {
    return (
      <p role="status" className="text-center type-body" data-testid="invitation-accepting">
        Abrindo o convite…
      </p>
    );
  }
  if (answer.outcome === "unexpected" || answer.outcome === "forbidden") {
    return (
      <p
        role="alert"
        className="text-sm font-medium text-destructive"
        data-testid="invitation-error"
      >
        {answer.outcome === "forbidden" ? APP_MESSAGES.forbidden : APP_MESSAGES.unexpected}
      </p>
    );
  }
  return (
    <InvitationNotice
      kind={answer.outcome}
      invitedEmail={answer.outcome === "other_email" ? answer.invitedEmail : undefined}
      signedIn
    />
  );
}
