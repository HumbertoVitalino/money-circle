// "Continuar" of the recovery link (F4.3; BR21.10, security-design §5). Only this POST calls
// verifyOtp, so an email scanner that opens the link does not spend the token. When verifyOtp is
// accepted, the HMAC of the token hash is kept for 2 days; when it fails, that mark tells "já foi
// usado" from "expirou" (the provider answers the same error for both). A failure to write the
// mark never blocks the recovery: only a later reuse would read "expirou", and it is reported.
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  createRecoveryLinkRepository,
  type RecoveryLinkRepository,
} from "@/account/infrastructure/recovery-link-repository";
import type { RequestMeta } from "@/app/_server/request";
import { type CookieJar, dropSessionMeta } from "@/platform/auth/cookies";
import { createAuthClient } from "@/platform/auth/supabase-server";
import { isSameOrigin } from "@/platform/http/origin";

export type RecoveryLinkOutcome =
  | { kind: "continue"; redirectTo: "/nova-senha" }
  | { kind: "used" }
  | { kind: "expired" }
  | { kind: "unavailable" }
  | { kind: "forbidden" };

export interface RecoveryLinkDeps {
  jar: CookieJar;
  meta: RequestMeta;
  client?: SupabaseClient;
  links?: RecoveryLinkRepository;
  /** Receives only a fixed outcome name (NFR13.15). */
  report?: (outcome: string) => void;
}

const TOKEN_HASH = /^[A-Za-z0-9_-]{10,200}$/;

export async function handleContinueRecovery(
  input: { tokenHash: unknown },
  deps: RecoveryLinkDeps,
): Promise<RecoveryLinkOutcome> {
  if (!isSameOrigin(deps.meta.origin)) return { kind: "forbidden" };
  const tokenHash = typeof input.tokenHash === "string" ? input.tokenHash : "";
  if (!TOKEN_HASH.test(tokenHash)) return { kind: "expired" };
  const links = deps.links ?? createRecoveryLinkRepository();
  const client = deps.client ?? createAuthClient(deps.jar);

  let failed: { status?: number } | null = null;
  try {
    const { data, error } = await client.auth.verifyOtp({
      type: "recovery",
      token_hash: tokenHash,
    });
    if (error || !data.session) failed = (error as { status?: number } | null) ?? { status: 400 };
  } catch {
    return { kind: "unavailable" };
  }

  if (failed) {
    if ((failed.status ?? 400) >= 500) return { kind: "unavailable" };
    try {
      return (await links.wasUsed(tokenHash)) ? { kind: "used" } : { kind: "expired" };
    } catch {
      return { kind: "expired" };
    }
  }

  try {
    await links.markUsed(tokenHash);
  } catch {
    deps.report?.("recovery_mark_failed");
  }
  // A new session (the recovery's): the proxy writes its own session_meta.
  dropSessionMeta(deps.jar);
  return { kind: "continue", redirectTo: "/nova-senha" };
}
