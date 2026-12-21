"use client";

// F5 with a session (BR10.5): accepts the invitation of the cookie as soon as the screen opens,
// then opens the confirmation (intent 261220, FR4.3). The accept is a Server Action (POST, origin
// checked), never the GET of the page. Another email, an expired or an invalid link show their
// notice; for another email she can change accounts right there (FR4.5).
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ActionResult } from "@/app/(app)/app-handlers";
import { APP_MESSAGES } from "@/app/(app)/messages";
import type { AcceptAnswer } from "./invite-handlers";
import { InvitationNotice } from "./InvitationNotice";
import { SwitchAccount } from "./SwitchAccount";

export function AcceptInvitation({
  acceptAction,
  signOutAction,
}: {
  acceptAction: () => Promise<AcceptAnswer>;
  signOutAction: () => Promise<ActionResult<null>>;
}) {
  const router = useRouter();
  const [answer, setAnswer] = useState<AcceptAnswer | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    acceptAction()
      .then((result) => {
        // Intent 261220 (FR4.3): the screen that says where she is now and what comes next.
        if (result.outcome === "accepted") {
          router.replace(`/boas-vindas/organizador/${result.organizerId}`);
        } else if (result.outcome === "unauthenticated") router.replace("/entrar");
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
      switchAccount={
        answer.outcome === "other_email" ? <SwitchAccount signOutAction={signOutAction} /> : null
      }
    />
  );
}
