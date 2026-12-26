// U7 configuration health check (cicd-pipeline.md, stage 7): with the right token, answers "ok"
// only when SESSION_META_SECRET has 64 characters (infrastructure-specification.md) and
// PRIVACY_CONTACT_EMAIL is a valid email. It never returns nor logs any value; a missing or wrong
// token gets "não autorizado". The token is compared in constant time.
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { validateEmail } from "@/account/domain/registration";
import { errorTypeOf, writeLog } from "@/platform/log/logger";

export const SESSION_META_SECRET_LENGTH = 64;

export interface ConfigHealthAnswer {
  status: 200 | 401 | 503;
  body: { status: "ok" | "indisponível" | "não autorizado" };
}

function sameToken(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function checkConfigHealth(
  token: string | null,
  env: {
    expectedToken: string | undefined;
    sessionMetaSecret: string | undefined;
    privacyContactEmail: string | undefined;
  },
): ConfigHealthAnswer {
  const started = performance.now();
  const log = (outcome: string, errorType?: string) =>
    writeLog({
      ts: new Date().toISOString(),
      level: outcome === "ok" ? "info" : outcome === "UNAUTHENTICATED" ? "warn" : "error",
      correlationId: randomUUID(),
      route: "api:saude/config",
      outcome,
      errorType,
      durationMs: performance.now() - started,
    });

  const expected = env.expectedToken ?? "";
  if (expected.length < 32 || !token || !sameToken(token, expected)) {
    log("UNAUTHENTICATED");
    return { status: 401, body: { status: "não autorizado" } };
  }
  try {
    const secretOk = (env.sessionMetaSecret ?? "").length === SESSION_META_SECRET_LENGTH;
    const email = env.privacyContactEmail ?? "";
    const emailOk = email.trim().length > 0 && validateEmail(email) === null;
    if (secretOk && emailOk) {
      log("ok");
      return { status: 200, body: { status: "ok" } };
    }
    // Only which kind of problem, never a value.
    log("UNAVAILABLE", secretOk ? "PrivacyContactEmail" : "SessionMetaSecret");
    return { status: 503, body: { status: "indisponível" } };
  } catch (error) {
    log("UNAVAILABLE", errorTypeOf(error));
    return { status: 503, body: { status: "indisponível" } };
  }
}
