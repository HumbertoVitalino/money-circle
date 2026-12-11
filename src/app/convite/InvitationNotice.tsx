// The screens of an invitation link that cannot be accepted (F5, BR10.4, BR10.5): expired, no
// longer valid, sent to another email, or too many attempts. Announced as an alert.
import Link from "next/link";
import { INVITATION_NOTICES } from "@/app/(app)/messages";

export type NoticeKind = "expired" | "not_found" | "rate_limited" | "other_email";

export function InvitationNotice({
  kind,
  invitedEmail,
  signedIn,
}: {
  kind: NoticeKind;
  invitedEmail?: string;
  signedIn: boolean;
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
      <h1 id="invitation-title" className="text-lg leading-[26px] font-semibold">
        Convite
      </h1>
      <p
        role="alert"
        className="rounded-md bg-accent px-4 py-3 text-[15px] text-accent-foreground"
        data-testid={`invitation-${kind}`}
      >
        {text}
      </p>
      <Link
        href={signedIn ? "/painel" : "/entrar"}
        className="font-semibold text-primary underline-offset-4 hover:underline"
        data-testid="invitation-continue"
      >
        {signedIn ? "Ir para o início" : "Entrar"}
      </Link>
    </section>
  );
}
