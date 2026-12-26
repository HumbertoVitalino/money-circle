// SignInArea, server side: sign-up, sign-in and resend (F1, F3; BR1.1–BR1.8; NFR3.7, NFR7.4,
// NFR14.1, NFR14.2). The Server Actions in actions.ts are thin wrappers over these handlers,
// which receive the cookie jar and the request facts so they can be tested without Next.js.
import { isAuthRetryableFetchError, type SupabaseClient } from "@supabase/supabase-js";
import {
  normalizeDisplayName,
  normalizeEmail,
  validateEmail,
  validateRegistration,
} from "@/account/domain/registration";
import {
  type AcceptedVersions,
  needsAcceptance,
  signupAcceptanceFor,
  signupAcceptanceToMetadata,
} from "@/account/domain/policy-acceptance";
import { currentVersions } from "@/account/legal/catalog";
import { latestAcceptanceFor } from "@/app/_server/account-use-cases";
import { type EntryLanding, entryLanding } from "@/app/_server/entry-landing";
import type { RequestMeta } from "@/app/_server/request";
import { inviteCodeFrom } from "@/app/convite/invite-cookie";
import { type CookieJar, dropSessionMeta } from "@/platform/auth/cookies";
import { type PersonSession, sessionIdOf } from "@/platform/auth/identity";
import { createAuthClient } from "@/platform/auth/supabase-server";
import { appOrigin, isSameOrigin } from "@/platform/http/origin";
import { createRateLimiter, type RateLimiter } from "@/platform/rate-limit/limiter";
import { AUTH_MESSAGES, fieldMessage } from "./messages";

export type AuthStatus =
  | "idle"
  | "invalid"
  | "sent"
  | "resent"
  | "wrong_credentials"
  | "unconfirmed"
  | "rate_limited"
  | "unavailable"
  | "email_failed"
  | "forbidden"
  | "signed_in";

export interface AuthFormState {
  status: AuthStatus;
  message?: string;
  /** Field → pt-BR text, for VALIDATION (shown under each field). */
  fieldErrors?: Partial<Record<"email" | "password" | "displayName" | "accepted", string>>;
  /** What the person typed (never the password), kept after any failure (NFR9.1). */
  values: { email: string; displayName?: string };
  /**
   * U7 (BR21.4, BR21.25): where "signed_in" goes. A Server Action redirect renders its target
   * inside the action's own response, so a redirect the proxy makes there would show "Antes de
   * começar" under the address of Início; the action therefore goes straight to the right page.
   */
  landing?: EntryLanding;
}

/** The outcome written to the log and the metric. */
export function outcomeOfAuth(state: AuthFormState): string {
  switch (state.status) {
    case "sent":
    case "resent":
    case "signed_in":
    case "idle":
      return "ok";
    case "rate_limited":
      return "RATE_LIMITED";
    case "forbidden":
      return "FORBIDDEN_ORIGIN";
    case "invalid":
      return "VALIDATION";
    case "wrong_credentials":
    case "unconfirmed":
      return "UNAUTHENTICATED";
    default:
      return "UNAVAILABLE";
  }
}

export interface AuthDeps {
  jar: CookieJar;
  meta: RequestMeta;
  limiter?: RateLimiter;
  client?: SupabaseClient;
  /** U7: the clock of the acceptance and of the catalog's current versions. */
  now?: () => Date;
  /** U7: the person's latest acceptance, read in her new session (security-design §2). */
  latestAcceptance?: (session: PersonSession) => Promise<AcceptedVersions | null>;
  /**
   * U3, BR10.6: the code of the invitation being followed. It goes in the return address of
   * the confirmation email, so the accept happens even when the email is opened on another
   * device.
   */
  inviteCode?: string | null;
}

/** The return address of the confirmation email (R-08; with the invitation code, BR10.6). */
export function confirmationUrl(inviteCode?: string | null): string {
  const base = `${appOrigin()}/auth/confirmar`;
  return inviteCode ? `${base}/convite/${inviteCode}` : base;
}

function clientOf(deps: AuthDeps): SupabaseClient {
  return deps.client ?? createAuthClient(deps.jar);
}

/**
 * F1. The answer is the same whether the email already had an account or not (BR1.4).
 * U7 (BR21.1, BR21.2): nothing is created without the ticked box, checked again here; the
 * acceptance (current versions and its moment) goes with the credential in user_metadata.
 */
export async function handleSignUp(
  input: { email: string; password: string; displayName: string; accepted?: unknown },
  deps: AuthDeps,
): Promise<AuthFormState> {
  const values = { email: input.email, displayName: input.displayName };
  if (!isSameOrigin(deps.meta.origin)) {
    return { status: "forbidden", message: AUTH_MESSAGES.forbidden, values };
  }
  const now = deps.now?.() ?? new Date();
  const acceptance = signupAcceptanceFor(input.accepted, currentVersions(now), now);
  const problems = [
    ...validateRegistration(input),
    ...(acceptance.ok ? [] : (acceptance.error.fields ?? [])),
  ];
  if (problems.length > 0 || !acceptance.ok) {
    return {
      status: "invalid",
      fieldErrors: Object.fromEntries(problems.map((p) => [p.field, fieldMessage(p.reason)])),
      values,
    };
  }
  const limiter = deps.limiter ?? createRateLimiter();
  if (!(await limiter.allowSignUp(deps.meta.address))) {
    return { status: "rate_limited", message: AUTH_MESSAGES.rateLimited, values };
  }

  let error: unknown;
  try {
    ({ error } = await clientOf(deps).auth.signUp({
      email: normalizeEmail(input.email),
      password: input.password,
      options: {
        data: {
          display_name: normalizeDisplayName(input.displayName),
          ...signupAcceptanceToMetadata(acceptance.value),
        },
        emailRedirectTo: confirmationUrl(deps.inviteCode),
      },
    }));
  } catch (thrown) {
    error = thrown;
  }

  if (error) {
    const code = (error as { code?: string }).code;
    // An existing account, or a confirmation email sent moments ago for the same address,
    // gets the very same answer as a new sign-up (BR1.4).
    if (
      code === "user_already_exists" ||
      code === "email_exists" ||
      code === "over_email_send_rate_limit"
    ) {
      return { status: "sent", message: AUTH_MESSAGES.sent, values };
    }
    if (code === "weak_password") {
      return {
        status: "invalid",
        fieldErrors: { password: fieldMessage("password.weak") },
        values,
      };
    }
    if (code === "over_request_rate_limit") {
      return { status: "rate_limited", message: AUTH_MESSAGES.rateLimited, values };
    }
    if (isAuthRetryableFetchError(error) || (error as { name?: string }).name === "TimeoutError") {
      return { status: "unavailable", message: AUTH_MESSAGES.unavailable, values };
    }
    // The credential may exist but the email could not be sent (BR1.6).
    return { status: "email_failed", message: AUTH_MESSAGES.emailFailed, values };
  }
  return { status: "sent", message: AUTH_MESSAGES.sent, values };
}

/** F3. Wrong email or wrong password give the same answer (BR1.7). */
export async function handleSignIn(
  input: { email: string; password: string },
  deps: AuthDeps,
): Promise<AuthFormState> {
  const values = { email: input.email };
  if (!isSameOrigin(deps.meta.origin)) {
    return { status: "forbidden", message: AUTH_MESSAGES.forbidden, values };
  }
  const emailProblem = validateEmail(input.email);
  if (emailProblem || input.password.length === 0) {
    return {
      status: "invalid",
      fieldErrors: {
        ...(emailProblem ? { email: fieldMessage(emailProblem.reason) } : {}),
        ...(input.password.length === 0 ? { password: fieldMessage("password.required") } : {}),
      },
      values,
    };
  }
  const email = normalizeEmail(input.email);
  const limiter = deps.limiter ?? createRateLimiter();
  if (!(await limiter.allowSignIn(email, deps.meta.address))) {
    return { status: "rate_limited", message: AUTH_MESSAGES.rateLimited, values };
  }

  let result: Awaited<ReturnType<SupabaseClient["auth"]["signInWithPassword"]>>;
  try {
    result = await clientOf(deps).auth.signInWithPassword({ email, password: input.password });
  } catch {
    return { status: "unavailable", message: AUTH_MESSAGES.unavailable, values };
  }

  const { data, error } = result;
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { status: "unconfirmed", message: AUTH_MESSAGES.unconfirmed, values };
    }
    if (error.code === "invalid_credentials" || error.status === 400) {
      await limiter.recordSignInFailure(email, deps.meta.address);
      return { status: "wrong_credentials", message: AUTH_MESSAGES.wrongCredentials, values };
    }
    if (error.code === "over_request_rate_limit") {
      return { status: "rate_limited", message: AUTH_MESSAGES.rateLimited, values };
    }
    return { status: "unavailable", message: AUTH_MESSAGES.unavailable, values };
  }

  // U7 (BR21.3, BR21.25): signing in never activates. The form's acceptance only counts through
  // the confirmation of that sign-up; a person still without a profile goes to "Antes de começar",
  // where the proxy sends her (security-design §2) and "Continuar" activates her.
  const sessionId = sessionIdOf(data.session?.access_token);
  if (!data.user?.email || !sessionId) {
    return { status: "unavailable", message: AUTH_MESSAGES.unavailable, values };
  }
  // A new session: the proxy writes its own session_meta on the next page (security-design §2).
  dropSessionMeta(deps.jar);
  return {
    status: "signed_in",
    values,
    landing: await landingAfterSignIn({ personId: data.user.id, sessionId }, deps),
  };
}

/**
 * BR21.4, BR21.25: "Antes de começar" when the latest acceptance is not of the current versions
 * (or there is none yet); then the open invitation (intent 261220, FR4.2), or the panel (intent
 * 261206, U4). If the acceptance cannot be read now, it goes on as if accepted: the proxy, or
 * /convite, reads it again on that page and still sends the person to "Antes de começar" (a
 * recoverable fallback, never a way around the acceptance).
 */
async function landingAfterSignIn(session: PersonSession, deps: AuthDeps): Promise<EntryLanding> {
  const now = deps.now?.() ?? new Date();
  const hasInvite = inviteCodeFrom(deps.jar) !== null;
  try {
    const latest = await (deps.latestAcceptance ?? latestAcceptanceFor)(session);
    const acceptancePending = needsAcceptance(latest, currentVersions(now));
    return entryLanding({ acceptancePending, hasInvite });
  } catch {
    return entryLanding({ acceptancePending: false, hasInvite });
  }
}

/** "Reenviar link": at most one per email every 60 s; never reveals whether the email exists. */
export async function handleResend(
  input: { email: string },
  deps: AuthDeps,
): Promise<AuthFormState> {
  const values = { email: input.email };
  if (!isSameOrigin(deps.meta.origin)) {
    return { status: "forbidden", message: AUTH_MESSAGES.forbidden, values };
  }
  const emailProblem = validateEmail(input.email);
  if (emailProblem) {
    return { status: "invalid", fieldErrors: { email: fieldMessage(emailProblem.reason) }, values };
  }
  const email = normalizeEmail(input.email);
  const limiter = deps.limiter ?? createRateLimiter();
  if (!(await limiter.allowResend(email))) {
    return { status: "rate_limited", message: AUTH_MESSAGES.rateLimited, values };
  }
  try {
    const { error } = await clientOf(deps).auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: confirmationUrl(deps.inviteCode) },
    });
    if (error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit") {
      return { status: "rate_limited", message: AUTH_MESSAGES.rateLimited, values };
    }
    if (error && (isAuthRetryableFetchError(error) || (error.status ?? 0) >= 500)) {
      return { status: "email_failed", message: AUTH_MESSAGES.emailFailed, values };
    }
  } catch {
    return { status: "email_failed", message: AUTH_MESSAGES.emailFailed, values };
  }
  return { status: "resent", message: AUTH_MESSAGES.resent, values };
}
