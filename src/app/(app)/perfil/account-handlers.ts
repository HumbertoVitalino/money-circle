// Perfil items of U7, server side (F6, F7, F8; BR21.13, BR21.15–BR21.18, security-design §6, §9):
// "Sair" ends this device's session in the provider and clears the cookies; "Tema" keeps the
// choice only in this browser's cookie; "Excluir minha conta" runs the all-or-nothing deletion
// and, on success, clears the cookies of this device. All are POST actions with the origin check.
// "Sair" and "Excluir minha conta" are also offered on "Antes de começar", so they do not refuse
// a pending acceptance.
import type { SupabaseClient } from "@supabase/supabase-js";
import { DELETION_REASONS } from "@/account/domain/account-deletion";
import {
  parseTheme,
  type Theme,
  THEME_COOKIE,
  THEME_COOKIE_MAX_AGE,
  isTheme,
} from "@/account/domain/theme";
import { ACCOUNT_MESSAGES } from "@/app/account-messages";
import { deleteAccountFor } from "@/app/_server/account-use-cases";
import type { RequestMeta } from "@/app/_server/request";
import { clearSessionCookies, type CookieJar } from "@/platform/auth/cookies";
import type { Identity } from "@/platform/auth/identity";
import { createAuthClient } from "@/platform/auth/supabase-server";
import { isSessionRevoked } from "@/platform/db/errors";
import { isSameOrigin } from "@/platform/http/origin";
import { observe, UnexpectedError } from "@/platform/log/observe";
import type { ActionResult } from "../app-handlers";

export interface AccountDeps {
  meta: RequestMeta;
  jar: CookieJar;
  identity: Identity | null;
  client?: SupabaseClient;
  deleteFor?: typeof deleteAccountFor;
}

const FORBIDDEN = { ok: false, kind: "forbidden", message: ACCOUNT_MESSAGES.forbidden } as const;
const SESSION_ENDED = {
  ok: false,
  kind: "unauthenticated",
  reason: "session_revoked",
  message: ACCOUNT_MESSAGES.sessionEnded,
} as const;

/** F6 "Sair" (BR21.13): only this device; the others stay connected. */
export async function handleSignOut(deps: AccountDeps): Promise<ActionResult<null>> {
  if (!isSameOrigin(deps.meta.origin)) return FORBIDDEN;
  return observe(
    "auth.sign_out",
    deps.meta.correlationId,
    async (): Promise<ActionResult<null>> => {
      try {
        await (deps.client ?? createAuthClient(deps.jar)).auth.signOut({ scope: "local" });
      } catch {
        // The session may already be gone in the provider; the cookies go anyway.
      }
      clearSessionCookies(deps.jar);
      return { ok: true, value: null };
    },
    () => "ok",
  );
}

/** F7 "Tema" (BR21.15): kept only in this browser; not personal data. */
export async function handleSetTheme(
  input: { theme: unknown },
  deps: Pick<AccountDeps, "meta" | "jar">,
): Promise<ActionResult<{ theme: Theme }>> {
  if (!isSameOrigin(deps.meta.origin)) return FORBIDDEN;
  if (!isTheme(input.theme)) {
    return { ok: false, kind: "validation", reason: "theme", message: ACCOUNT_MESSAGES.forbidden };
  }
  const theme = parseTheme(input.theme);
  deps.jar.set(THEME_COOKIE, theme, {
    path: "/",
    sameSite: "lax",
    secure: true,
    httpOnly: true,
    maxAge: THEME_COOKIE_MAX_AGE,
  });
  return { ok: true, value: { theme } };
}

/** F8 "Excluir conta" (BR21.16–BR21.18). `deleted: false` is "conta já excluída". */
export async function handleDeleteAccount(
  input: { confirmation: unknown },
  deps: AccountDeps,
): Promise<ActionResult<{ deleted: boolean }>> {
  if (!isSameOrigin(deps.meta.origin)) return FORBIDDEN;
  const identity = deps.identity;
  if (!identity) return SESSION_ENDED;
  try {
    const result = await observe(
      "account.delete",
      deps.meta.correlationId,
      async (): Promise<ActionResult<{ deleted: boolean }>> => {
        try {
          const outcome = await (deps.deleteFor ?? deleteAccountFor)(identity, input);
          if (outcome.ok) return outcome;
          return {
            ok: false,
            kind: "validation",
            reason: DELETION_REASONS.confirmation,
            message: ACCOUNT_MESSAGES.confirmationRequired,
          };
        } catch (error) {
          if (isSessionRevoked(error)) return SESSION_ENDED;
          throw error;
        }
      },
      (r) =>
        r.ok ? (r.value.deleted ? "ok" : "ALREADY_DELETED") : (r.reason ?? r.kind).toUpperCase(),
    );
    // The account (and every session of hers) is gone: this browser forgets it too.
    if (result.ok || result === SESSION_ENDED) clearSessionCookies(deps.jar);
    return result;
  } catch (error) {
    const correlationId =
      error instanceof UnexpectedError ? error.correlationId : deps.meta.correlationId;
    return { ok: false, kind: "unexpected", message: ACCOUNT_MESSAGES.deleteFailed, correlationId };
  }
}
