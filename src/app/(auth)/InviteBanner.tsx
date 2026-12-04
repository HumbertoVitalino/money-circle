// T1 with an invitation (F5, BR10.6): "Rafa convidou você para Casa", above the form, from the
// code in the short-lived cookie. Only the names come from the database, never the email
// (private.invitation_preview). Announced as a region (NFR8.3).
import { openInvitationFor } from "@/app/_server/organizer-use-cases";
import { requestMeta } from "@/app/_server/request";
import { inviteCodeFrom } from "@/app/convite/invite-cookie";
import { nextCookieJar } from "@/platform/auth/next-cookies";

export function inviteBannerText(organizerName: string, inviterName: string | null): string {
  return inviterName
    ? `${inviterName} convidou você para ${organizerName}`
    : `Você foi convidado para ${organizerName}`;
}

export async function InviteBanner() {
  const code = inviteCodeFrom(await nextCookieJar());
  if (!code) return null;
  let outcome;
  try {
    outcome = await openInvitationFor(code, (await requestMeta()).address);
  } catch {
    // Without the preview the screen works as before; the accept checks the link again.
    return null;
  }
  if (outcome.state !== "valid") return null;
  return (
    <section
      aria-label="Convite"
      data-testid="invite-banner"
      className="mb-4 rounded-md bg-accent px-4 py-3 text-[15px] font-medium text-accent-foreground"
    >
      {inviteBannerText(outcome.organizerName, outcome.inviterName)}
    </section>
  );
}
