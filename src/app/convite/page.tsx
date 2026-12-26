import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { needsAcceptance } from "@/account/domain/policy-acceptance";
import { currentVersions } from "@/account/legal/catalog";
import { latestAcceptanceFor } from "@/app/_server/account-use-cases";
import { signOutAction } from "@/app/(app)/perfil/account-actions";
import { openInvitationFor } from "@/app/_server/organizer-use-cases";
import { requestMeta } from "@/app/_server/request";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { EntryShell } from "@/ui-kit/AppShell/EntryShell";
import { AcceptInvitation } from "./AcceptInvitation";
import { acceptInvitationAction } from "./actions";
import { inviteCodeFrom } from "./invite-cookie";
import { InvitationNotice } from "./InvitationNotice";
import { InvitationWelcome } from "./InvitationWelcome";

export const metadata: Metadata = { title: "Convite · Orçabeto", referrer: "no-referrer" };
export const dynamic = "force-dynamic";

/**
 * /convite (F5): the code is in the cookie, never in this address. With a session, the invitation is
 * accepted (BR10.5). Intent 261220: without one, a valid link has its own screen, with "Criar conta"
 * and "Já tenho conta" (FR4.1); and (FR4.2, NFR2) while the legal texts in force are still to
 * accept, "Antes de começar" comes first and brings the person back here; the cookie stays.
 */
export default async function InvitationPage() {
  const jar = await nextCookieJar();
  const code = inviteCodeFrom(jar);
  const identity = await getIdentity(jar);

  let content;
  if (!identity) {
    const outcome = code
      ? await openInvitationFor(code, (await requestMeta()).address)
      : ({ state: "not_found" } as const);
    content =
      outcome.state === "valid" ? (
        <InvitationWelcome
          organizerName={outcome.organizerName}
          inviterName={outcome.inviterName}
        />
      ) : (
        <InvitationNotice kind={outcome.state} signedIn={false} />
      );
  } else if (!code) {
    content = <InvitationNotice kind="not_found" signedIn />;
  } else {
    const latest = await orSessionEnded(latestAcceptanceFor(identity));
    if (needsAcceptance(latest, currentVersions(new Date()))) redirect("/antes-de-comecar");
    content = (
      <AcceptInvitation acceptAction={acceptInvitationAction} signOutAction={signOutAction} />
    );
  }

  return <EntryShell>{content}</EntryShell>;
}
