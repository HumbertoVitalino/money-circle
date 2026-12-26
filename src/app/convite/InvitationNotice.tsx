// The screens of an invitation link that cannot be accepted (F5, BR10.4, BR10.5): expired, no
// longer valid, sent to another email, or too many attempts. Announced as an alert.
// The way on is the one action of the screen, so it is the apricot one (intent 261214, U4). Intent
// 261220 (FR4.5): for another email, changing accounts comes first and the panel second.
import Link from "next/link";
import type { ReactNode } from "react";
import { INVITATION_NOTICES } from "@/app/(app)/messages";
import { buttonVariants } from "@/ui-kit/Button/Button";

export type NoticeKind = "expired" | "not_found" | "rate_limited" | "other_email";

export function InvitationNotice({
  kind,
  invitedEmail,
  signedIn,
  switchAccount,
}: {
  kind: NoticeKind;
  invitedEmail?: string;
  signedIn: boolean;
  /** FR4.5: "Sair e entrar com outra conta", the main action when there is one. */
  switchAccount?: ReactNode;
}) {
  const text =
    kind === "other_email"
      ? INVITATION_NOTICES.otherEmail(invitedEmail ?? "")
      : INVITATION_NOTICES[kind];
  return (
    <section
      aria-labelledby="invitation-title"
      className="flex flex-col gap-4"
      data-testid="invitation-notice"
    >
      <h1 id="invitation-title" className="type-section">
        Convite
      </h1>
      <p
        role="alert"
        className="rounded-field bg-muted px-4 py-3 type-body text-foreground"
        data-testid={`invitation-${kind}`}
      >
        {text}
      </p>
      {switchAccount}
      <Link
        href={signedIn ? "/painel" : "/entrar"}
        className={buttonVariants({
          variant: switchAccount ? "outline" : "accent",
          size: "lg",
          block: true,
        })}
        data-testid="invitation-continue"
      >
        {switchAccount ? "Ir para o Painel" : signedIn ? "Ir para o início" : "Entrar"}
      </Link>
    </section>
  );
}
