// "Antes de começar", server side (F3; BR21.4, BR21.5, BR21.24). "Continuar" accepts exactly the
// versions shown and rewrites session_meta with them, so the proxy lets the person in at once;
// "Não quero criar a conta" removes a person without profile from the provider and clears the
// cookies. Both are POST actions with the origin check, run in the person's transaction with the
// live session (security-design §3, §7).
import type { AcceptPolicyInput } from "@/account/application/accept-policy";
import { signSessionMeta } from "@/account/domain/session-meta";
import { currentVersions } from "@/account/legal/catalog";
import { ACCOUNT_MESSAGES } from "@/app/account-messages";
import { type EntryLanding, entryLanding } from "@/app/_server/entry-landing";
import { inviteCodeFrom } from "@/app/convite/invite-cookie";
import { acceptPolicyFor, giveUpSignupFor } from "@/app/_server/account-use-cases";
import type { RequestMeta } from "@/app/_server/request";
import type { ActionResult } from "@/app/(app)/app-handlers";
import { clearSessionCookies, type CookieJar, writeSessionMeta } from "@/platform/auth/cookies";
import type { Identity } from "@/platform/auth/identity";
import { isSessionRevoked } from "@/platform/db/errors";
import { isSameOrigin } from "@/platform/http/origin";
import { observe, UnexpectedError } from "@/platform/log/observe";
import type { Result } from "@/shared-kernel/contracts/result.v1";

export interface BeforeYouStartDeps {
  meta: RequestMeta;
  jar: CookieJar;
  identity: Identity | null;
  now?: () => Date;
  acceptFor?: typeof acceptPolicyFor;
  giveUpFor?: typeof giveUpSignupFor;
  secret?: () => string | undefined;
}

const SESSION_ENDED = {
  ok: false,
  kind: "unauthenticated",
  reason: "session_revoked",
  message: ACCOUNT_MESSAGES.sessionEnded,
} as const;

function outcomeOf(result: ActionResult<unknown>): string {
  if (result.ok) return "ok";
  return (result.reason ?? result.kind).toUpperCase();
}

/** The frame of the F3 actions: origin, identity, revoked session, logged and measured. */
async function frame<T>(
  route: string,
  deps: BeforeYouStartDeps,
  work: (identity: Identity) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  if (!isSameOrigin(deps.meta.origin)) {
    return { ok: false, kind: "forbidden", message: ACCOUNT_MESSAGES.forbidden };
  }
  const identity = deps.identity;
  if (!identity) return SESSION_ENDED;
  try {
    const result = await observe(
      route,
      deps.meta.correlationId,
      async (): Promise<ActionResult<T>> => {
        try {
          return await work(identity);
        } catch (error) {
          if (isSessionRevoked(error)) return SESSION_ENDED;
          throw error;
        }
      },
      outcomeOf,
    );
    if (result === SESSION_ENDED) clearSessionCookies(deps.jar);
    return result;
  } catch (error) {
    const correlationId =
      error instanceof UnexpectedError ? error.correlationId : deps.meta.correlationId;
    return { ok: false, kind: "unexpected", message: ACCOUNT_MESSAGES.unavailable, correlationId };
  }
}

function fromAcceptance(
  result: Result<{ activated: boolean }>,
): ActionResult<{ activated: boolean }> {
  if (result.ok) return result;
  if (result.error.code === "CONFLICT") {
    return {
      ok: false,
      kind: "conflict",
      reason: result.error.reason,
      message: ACCOUNT_MESSAGES.versionChanged,
    };
  }
  return {
    ok: false,
    kind: "validation",
    reason: result.error.reason,
    message: ACCOUNT_MESSAGES.acceptanceRequired,
  };
}

/** Intent 261220 (FR4.2): where to go on, decided here because the invitation cookie is HttpOnly. */
export interface PolicyAccepted {
  activated: boolean;
  landing: EntryLanding;
}

/** "Continuar" (F3.3). */
export function handleAcceptPolicy(
  input: AcceptPolicyInput,
  deps: BeforeYouStartDeps,
): Promise<ActionResult<PolicyAccepted>> {
  return frame("policy.accept", deps, async (identity) => {
    const now = deps.now ?? (() => new Date());
    const result = fromAcceptance(await (deps.acceptFor ?? acceptPolicyFor)(identity, input, now));
    if (!result.ok) return result;
    // The proxy reads the accepted versions from session_meta: rewrite it right away.
    const current = currentVersions(now());
    writeSessionMeta(
      deps.jar,
      signSessionMeta(
        {
          sid: identity.sessionId,
          pv: current.policyVersion,
          tv: current.termsVersion,
          lu: now().getTime(),
        },
        (deps.secret ?? (() => process.env.SESSION_META_SECRET))(),
      ),
    );
    const landing = entryLanding({
      acceptancePending: false,
      hasInvite: inviteCodeFrom(deps.jar) !== null,
    });
    return { ok: true, value: { ...result.value, landing } };
  });
}

/** "Não quero criar a conta" (F3.5, BR21.24). */
export function handleGiveUpSignup(
  deps: BeforeYouStartDeps,
): Promise<ActionResult<{ removed: boolean }>> {
  return frame("account.give_up", deps, async (identity) => {
    const result = await (deps.giveUpFor ?? giveUpSignupFor)(identity);
    if (!result.ok) {
      return {
        ok: false,
        kind: "forbidden",
        reason: result.error.reason,
        message: ACCOUNT_MESSAGES.forbidden,
      };
    }
    clearSessionCookies(deps.jar);
    return result;
  });
}
