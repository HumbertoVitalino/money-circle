// Email confirmation link (R-08, security-design §1). The versioned email template points to
// /auth/confirmar with the token hash and the type. The server checks the hash with Supabase
// Auth (verifyOtp), writes the session cookies and activates the person. It does not depend on
// a verifier kept by the browser of the sign-up, so it works in any browser or device.
import type { EmailOtpType, SupabaseClient } from "@supabase/supabase-js";
import type { ActivationIdentity } from "@/account/application/activate-person";
import type { CookieJar } from "@/platform/auth/cookies";
import { createAuthClient } from "@/platform/auth/supabase-server";

const ALLOWED_TYPES = new Set<EmailOtpType>(["email", "signup"]);

export type ConfirmOutcome =
  | { kind: "confirmed"; activated: boolean; redirectTo: "/inicio" }
  | { kind: "invalid_link"; redirectTo: "/entrar?link=invalido" }
  | { kind: "unavailable"; redirectTo: "/entrar?link=indisponivel" };

export interface ConfirmDeps {
  jar: CookieJar;
  activate: (identity: ActivationIdentity) => Promise<unknown>;
  client?: SupabaseClient;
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
  let activated = false;
  try {
    await deps.activate({
      personId: data.user.id,
      verifiedEmail: data.user.email,
      displayName: typeof metadata.display_name === "string" ? metadata.display_name : null,
    });
    activated = true;
  } catch {
    // The home offers "Tentar de novo"; the next sign-in repeats the activation (F2.5).
    activated = false;
  }
  return { kind: "confirmed", activated, redirectTo: "/inicio" };
}
