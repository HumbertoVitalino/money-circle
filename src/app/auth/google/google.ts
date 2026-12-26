// "Entrar com Google" (F2; BR21.6–BR21.8, security-design §4). The server starts the PKCE flow
// (the code verifier stays in the HttpOnly cookie @supabase/ssr writes) and, on the way back,
// exchanges the code for the session and redirects to a clean URL. Nothing is activated here:
// a person without profile, or without the current acceptance, is taken by the proxy to
// "Antes de começar", and the form's SignupAcceptance is never used (BR21.25).
import type { SupabaseClient } from "@supabase/supabase-js";
import { entryLanding } from "@/app/_server/entry-landing";
import { inviteCodeFrom } from "@/app/convite/invite-cookie";
import { type CookieJar, dropSessionMeta } from "@/platform/auth/cookies";
import { createAuthClient } from "@/platform/auth/supabase-server";
import { appOrigin } from "@/platform/http/origin";

export const GOOGLE_RETURN_PATH = "/auth/google/retorno";
export const GOOGLE_FAILED_PATH = "/entrar?aviso=google-falhou";

export interface GoogleDeps {
  jar: CookieJar;
  client?: SupabaseClient;
}

export type GoogleOutcome = { kind: "redirect"; to: string; outcome: string };

export async function startGoogle(deps: GoogleDeps): Promise<GoogleOutcome> {
  const client = deps.client ?? createAuthClient(deps.jar);
  try {
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${appOrigin()}${GOOGLE_RETURN_PATH}`, skipBrowserRedirect: true },
    });
    if (error || !data.url)
      return { kind: "redirect", to: GOOGLE_FAILED_PATH, outcome: "UNAVAILABLE" };
    const target = new URL(data.url);
    if (
      target.protocol !== "https:" &&
      target.hostname !== "127.0.0.1" &&
      target.hostname !== "localhost"
    ) {
      return { kind: "redirect", to: GOOGLE_FAILED_PATH, outcome: "UNAVAILABLE" };
    }
    return { kind: "redirect", to: target.toString(), outcome: "ok" };
  } catch {
    return { kind: "redirect", to: GOOGLE_FAILED_PATH, outcome: "UNAVAILABLE" };
  }
}

/**
 * The return from Google. Cancelled ("access_denied"): back to T1 without a message. Failed or
 * without a code: T1 with "Não foi possível entrar com o Google." (BR21.8). Authorized: the panel,
 * where the proxy decides between the personal space and "Antes de começar". Intent 261220 (FR4.2):
 * with an open invitation, /convite, which sends to "Antes de começar" first when the legal texts
 * are still to accept; before, the invitation was lost here.
 */
export async function finishGoogle(
  params: { code: string | null; error: string | null },
  deps: GoogleDeps,
): Promise<GoogleOutcome> {
  if (params.error === "access_denied") {
    return { kind: "redirect", to: "/entrar", outcome: "CANCELLED" };
  }
  if (params.error || !params.code || !/^[A-Za-z0-9_-]{8,512}$/.test(params.code)) {
    return { kind: "redirect", to: GOOGLE_FAILED_PATH, outcome: "VALIDATION" };
  }
  const client = deps.client ?? createAuthClient(deps.jar);
  try {
    const { data, error } = await client.auth.exchangeCodeForSession(params.code);
    if (error || !data.session) {
      return { kind: "redirect", to: GOOGLE_FAILED_PATH, outcome: "UNAUTHENTICATED" };
    }
  } catch {
    return { kind: "redirect", to: GOOGLE_FAILED_PATH, outcome: "UNAVAILABLE" };
  }
  dropSessionMeta(deps.jar);
  // The acceptance is read by the proxy (the panel) or by /convite, with the new session.
  const to = entryLanding({
    acceptancePending: false,
    hasInvite: inviteCodeFrom(deps.jar) !== null,
  });
  return { kind: "redirect", to, outcome: "ok" };
}
