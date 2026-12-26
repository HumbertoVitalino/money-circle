// AcceptArea, server side (F5, BR10.5): the accept with a session, from the code in the cookie.
// The origin is checked first, then the session; the action is logged and measured as
// "invitation.accept", never with the code or an email (NFR13.8, NFR14.4).
import { acceptInvitationFor } from "@/app/_server/organizer-use-cases";
import type { RequestMeta } from "@/app/_server/request";
import { clearSessionCookies, type CookieJar } from "@/platform/auth/cookies";
import type { Identity } from "@/platform/auth/identity";
import { isSessionRevoked } from "@/platform/db/errors";
import { isSameOrigin } from "@/platform/http/origin";
import { observe } from "@/platform/log/observe";
import { clearInviteCookie, inviteCodeFrom } from "./invite-cookie";

export type AcceptAnswer =
  /** Intent 261220 (FR4.3): the organizer she is in now, for the screen that confirms it. */
  | { outcome: "accepted"; organizerId: string }
  | { outcome: "other_email"; invitedEmail: string }
  | { outcome: "expired" | "not_found" | "rate_limited" }
  | { outcome: "unauthenticated" | "forbidden" | "unexpected"; correlationId?: string };

export interface AcceptDeps {
  meta: RequestMeta;
  identity: Identity | null;
  jar: CookieJar;
}

export async function handleAcceptInvitation(deps: AcceptDeps): Promise<AcceptAnswer> {
  if (!isSameOrigin(deps.meta.origin)) return { outcome: "forbidden" };
  const identity = deps.identity;
  if (!identity) return { outcome: "unauthenticated" };
  const code = inviteCodeFrom(deps.jar);
  try {
    const result = await observe(
      "invitation.accept",
      deps.meta.correlationId,
      () => acceptInvitationFor(identity, code, deps.meta.address),
      (r) =>
        r.outcome === "accepted" || r.outcome === "already_member" ? "ok" : r.outcome.toUpperCase(),
    );
    switch (result.outcome) {
      case "accepted":
      case "already_member":
        clearInviteCookie(deps.jar);
        return { outcome: "accepted", organizerId: result.organizerId };
      case "other_email":
        // Kept: the person may sign in with the invited account and open it again.
        return { outcome: "other_email", invitedEmail: result.invitedEmail };
      case "rate_limited":
        return { outcome: "rate_limited" };
      default:
        clearInviteCookie(deps.jar);
        return { outcome: result.outcome };
    }
  } catch (error) {
    // U7 (BR21.22): the device session was revoked; the invitation cookie stays for the next entry.
    if (isSessionRevoked(error)) {
      clearSessionCookies(deps.jar);
      return { outcome: "unauthenticated" };
    }
    return { outcome: "unexpected", correlationId: deps.meta.correlationId };
  }
}
