// SMTP health check (cicd-pipeline.md of U3, stage 7): with the right token, opens the SMTP
// connection and authenticates (Nodemailer `verify`), without sending an email nor spending the
// quota. Answers only "ok" or "indisponível"; a missing or wrong token gets "não autorizado".
// The token is compared in constant time and never logged.
import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import { errorTypeOf, writeLog } from "@/platform/log/logger";

export const HEALTH_TOKEN_HEADER = "x-health-check-token";

export interface EmailHealthAnswer {
  status: 200 | 401 | 503;
  body: { status: "ok" | "indisponível" | "não autorizado" };
}

function sameToken(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function checkEmailHealth(
  token: string | null,
  deps: { expected: string | undefined; verify: () => Promise<boolean> },
): Promise<EmailHealthAnswer> {
  const started = performance.now();
  const log = (outcome: string, errorType?: string) =>
    writeLog({
      ts: new Date().toISOString(),
      level: outcome === "ok" ? "info" : outcome === "UNAUTHENTICATED" ? "warn" : "error",
      correlationId: randomUUID(),
      route: "api:saude/email",
      outcome,
      errorType,
      durationMs: performance.now() - started,
    });

  const expected = deps.expected ?? "";
  if (expected.length < 32 || !token || !sameToken(token, expected)) {
    log("UNAUTHENTICATED");
    return { status: 401, body: { status: "não autorizado" } };
  }
  let healthy = false;
  let errorType: string | undefined;
  try {
    healthy = await deps.verify();
  } catch (error) {
    errorType = errorTypeOf(error);
  }
  log(healthy ? "ok" : "unexpected", healthy ? undefined : (errorType ?? "SmtpCheckFailed"));
  return healthy
    ? { status: 200, body: { status: "ok" } }
    : { status: 503, body: { status: "indisponível" } };
}
