// The short-lived cookie that carries the invitation code until the person is signed in
// (BR10.6, NFR14.4): HttpOnly, Secure, SameSite=Lax and at most 1 hour. Written only by the
// server (the /convite/<código> route and the accept action). Server only.
import type { CookieJar } from "@/platform/auth/cookies";
import { isInviteCode } from "@/organizers/domain/invite-code";

export const INVITE_COOKIE = "invite_code";

export const INVITE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60,
} as const;

/** The code in the cookie, when it has the shape of a code. */
export function inviteCodeFrom(jar: Pick<CookieJar, "getAll">): string | null {
  const value = jar.getAll().find((cookie) => cookie.name === INVITE_COOKIE)?.value;
  return isInviteCode(value) ? value : null;
}

/** Removes the cookie once the invitation was used or is no longer valid. */
export function clearInviteCookie(jar: Pick<CookieJar, "set">): void {
  jar.set(INVITE_COOKIE, "", { ...INVITE_COOKIE_OPTIONS, maxAge: 0 });
}
