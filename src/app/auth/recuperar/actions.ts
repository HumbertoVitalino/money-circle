"use server";

// "Continuar" of the recovery link (F4.3). Spends the link with verifyOtp and opens "Criar nova
// senha" in the recovery session; otherwise answers "já foi usado" or "expirou" (BR21.10).
import { redirect } from "next/navigation";
import { requestMeta } from "@/app/_server/request";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { writeLog } from "@/platform/log/logger";
import { observe } from "@/platform/log/observe";
import { handleContinueRecovery, type RecoveryLinkOutcome } from "./recovery-link";

export type ContinueState = { status: "idle" } | Exclude<RecoveryLinkOutcome, { kind: "continue" }>;

export async function continueRecovery(
  _previous: ContinueState,
  form: FormData,
): Promise<ContinueState> {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  let outcome: RecoveryLinkOutcome;
  try {
    outcome = await observe(
      "auth.recovery_continue",
      meta.correlationId,
      () =>
        handleContinueRecovery(
          { tokenHash: form.get("token_hash") },
          {
            jar,
            meta,
            report: (name) =>
              writeLog({
                ts: new Date().toISOString(),
                level: "error",
                correlationId: meta.correlationId,
                route: "auth.recovery_continue",
                outcome: "UNAVAILABLE",
                errorType: name,
              }),
          },
        ),
      (result) => (result.kind === "continue" ? "ok" : result.kind.toUpperCase()),
    );
  } catch {
    outcome = { kind: "unavailable" };
  }
  if (outcome.kind === "continue") redirect(outcome.redirectTo);
  return outcome;
}
