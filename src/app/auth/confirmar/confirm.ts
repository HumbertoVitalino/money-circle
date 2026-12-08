// Email confirmation link (R-08, security-design §1). The versioned email template points to
// /auth/confirmar with the token hash and the type. The server checks the hash with Supabase
// Auth (verifyOtp), writes the session cookies and activates the person. It does not depend on
// a verifier kept by the browser of the sign-up, so it works in any browser or device.
import type { EmailOtpType, SupabaseClient } from "@supabase/supabase-js";
import type { ActivationIdentity } from "@/account/application/activate-person";
import {
  acceptanceFromSignup,
  type NewPolicyAcceptance,
  signupAcceptanceFromMetadata,
} from "@/account/domain/policy-acceptance";
import { currentVersions } from "@/account/legal/catalog";
import { type CookieJar, dropSessionMeta } from "@/platform/auth/cookies";
import { type PersonSession, sessionIdOf } from "@/platform/auth/identity";
import { createAuthClient } from "@/platform/auth/supabase-server";

const ALLOWED_TYPES = new Set<EmailOtpType>(["email", "signup"]);

export type ConfirmOutcome =
  // Intent 261206, U4 (BR2.1): the panel, which sends to the welcome when it applies.
  | { kind: "confirmed"; activated: boolean; redirectTo: "/painel" }
  | { kind: "invalid_link"; redirectTo: "/entrar?link=invalido" }
  | { kind: "unavailable"; redirectTo: "/entrar?link=indisponivel" };

export interface ConfirmDeps {
  jar: CookieJar;
  activate: (
    identity: ActivationIdentity & PersonSession,
    acceptance: NewPolicyAcceptance,
  ) => Promise<unknown>;
  client?: SupabaseClient;
  now?: () => Date;
}

export async function confirmEmail(
  params: { tokenHash: string | null; type: string | null },
  deps: ConfirmDeps,
): Promise<ConfirmOutcome> {
  const type = (params.type ?? "email") as EmailOtpType;
  const tokenHash = params.tokenHash ?? "";
  if (!ALLOWED_TYPES.has(type) || !/^[A-Za-z0-9_-]{10,200}$/.test(tokenHash)) {
    return { kind: "invalid_link", redirectTo: "/entrar?link=invalido" };
  }

  const client = deps.client ?? createAuthClient(deps.jar);
  let result: Awaited<ReturnType<SupabaseClient["auth"]["verifyOtp"]>>;
  try {
    result = await client.auth.verifyOtp({ token_hash: tokenHash, type });
  } catch {
    return { kind: "unavailable", redirectTo: "/entrar?link=indisponivel" };
  }
  const { data, error } = result;
  if (error || !data.user?.email) {
    // Expired, already used or unknown: "Este link não vale mais." with "Reenviar link".
    const status = (error as { status?: number } | null)?.status ?? 400;
    return status >= 500
      ? { kind: "unavailable", redirectTo: "/entrar?link=indisponivel" }
      : { kind: "invalid_link", redirectTo: "/entrar?link=invalido" };
  }

  const metadata = (data.user.user_metadata ?? {}) as Record<string, unknown>;
  const sessionId = sessionIdOf(data.session?.access_token);
  dropSessionMeta(deps.jar);
  // U7 (BR21.3, BR21.4, BR21.25): the form's acceptance becomes the PolicyAcceptance only here,
  // in the confirmation of that sign-up, and only when its versions are still the current ones.
  // Otherwise nothing is activated and the proxy leads to "Antes de começar".
  const acceptance = acceptanceFromSignup(
    signupAcceptanceFromMetadata(metadata),
    currentVersions(deps.now?.() ?? new Date()),
  );
  if (!acceptance) return { kind: "confirmed", activated: false, redirectTo: "/painel" };

  let activated = false;
  try {
    // U7 (NFR14.15): the activation runs in a transaction of this new device session.
    if (!sessionId) throw new Error("confirmation without session_id");
    await deps.activate(
      {
        personId: data.user.id,
        sessionId,
        verifiedEmail: data.user.email,
        displayName: typeof metadata.display_name === "string" ? metadata.display_name : null,
      },
      acceptance,
    );
    activated = true;
  } catch {
    // Rolled back: the home shows "Tentar de novo", which leads to "Antes de começar" (F2.5, F3).
    activated = false;
  }
  return { kind: "confirmed", activated, redirectTo: "/painel" };
}
