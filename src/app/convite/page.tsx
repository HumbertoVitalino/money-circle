import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { openInvitationFor } from "@/app/_server/organizer-use-cases";
import { requestMeta } from "@/app/_server/request";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { AppShell, BrandLockup } from "@/ui-kit/AppShell/AppShell";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { AcceptInvitation } from "./AcceptInvitation";
import { acceptInvitationAction } from "./actions";
import { inviteCodeFrom } from "./invite-cookie";
import { InvitationNotice } from "./InvitationNotice";

export const metadata: Metadata = { title: "Convite · Orçabeto", referrer: "no-referrer" };
export const dynamic = "force-dynamic";

/**
 * /convite (F5): the code is in the cookie, never in this address. Without a session, a valid
 * link leads to "Entrar" with the invitation banner (BR10.6); with a session, the invitation is
 * accepted (BR10.5).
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
    if (outcome.state === "valid") redirect("/entrar");
    content = <InvitationNotice kind={outcome.state} signedIn={false} />;
  } else if (!code) {
    content = <InvitationNotice kind="not_found" signedIn />;
  } else {
    content = <AcceptInvitation acceptAction={acceptInvitationAction} />;
  }

  return (
    <AppShell corner={<ThemeToggle />}>
      <header className="flex flex-col gap-2 pt-12 pb-8">
        <BrandLockup />
      </header>
      <main>{content}</main>
    </AppShell>
  );
}
