// Account application: "Enviar link" in "Recuperar senha" (F5; BR21.9, BR21.20, security-design
// §5). The answer is always the same, whether the email exists, the limit was reached or the
// provider failed, so the screen never reveals who has an account. The limiter counts by the HMAC
// of the email (1 per 60 s, 5 per hour); above it the provider is not called. A provider error is
// only reported by its code, never with the email.
import { normalizeEmail, validateEmail } from "@/account/domain/registration";
import type { RateLimiter } from "@/platform/rate-limit/limiter";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok, validation } from "@/shared-kernel/result";

/** What the provider answered, reduced to what may be logged. */
export interface RecoverySendOutcome {
  errorCode?: string;
}

export interface RequestPasswordRecoveryDeps {
  limiter: Pick<RateLimiter, "allowRecovery">;
  /** resetPasswordForEmail with the /auth/recuperar link (no PKCE). */
  sendRecoveryEmail: (email: string) => Promise<RecoverySendOutcome>;
  /** Receives only the error code (or "rate_limited"), for the log and the metric. */
  report?: (outcome: string) => void;
}

/** The same `{ sent: true }` in every case after a valid email. */
export async function requestPasswordRecovery(
  input: { email: unknown },
  deps: RequestPasswordRecoveryDeps,
): Promise<Result<{ sent: true }>> {
  const typed = typeof input.email === "string" ? input.email : "";
  const problem = validateEmail(typed);
  if (problem) return validation(problem.field, problem.reason);
  const email = normalizeEmail(typed);

  try {
    if (!(await deps.limiter.allowRecovery(email))) {
      deps.report?.("rate_limited");
      return ok({ sent: true });
    }
    const outcome = await deps.sendRecoveryEmail(email);
    deps.report?.(outcome.errorCode ?? "ok");
  } catch (error) {
    // The same answer: a failure here must not tell the email apart (BR21.20). It is logged.
    deps.report?.(error instanceof Error ? error.name : "unknown_error");
  }
  return ok({ sent: true });
}
