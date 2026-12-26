"use server";

// Server Action of T2 "Recuperar senha" (F4). A thin wrapper over recovery-handlers.ts; the
// log carries only the outcome and the provider's error code, never the email (NFR13.15).
import { requestMeta } from "@/app/_server/request";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { writeLog } from "@/platform/log/logger";
import { observe } from "@/platform/log/observe";
import { ACCOUNT_MESSAGES } from "@/app/account-messages";
import { handleRequestRecovery, type RecoveryFormState } from "./recovery-handlers";

export async function requestRecovery(
  _previous: RecoveryFormState,
  form: FormData,
): Promise<RecoveryFormState> {
  const value = form.get("email");
  const email = typeof value === "string" ? value.slice(0, 500) : "";
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  try {
    return await observe(
      "auth.recovery_request",
      meta.correlationId,
      () =>
        handleRequestRecovery(
          { email },
          {
            jar,
            meta,
            report: (code) =>
              writeLog({
                ts: new Date().toISOString(),
                level: code === "ok" ? "info" : "warn",
                correlationId: meta.correlationId,
                route: "auth.recovery_send",
                outcome: code === "ok" ? "ok" : "PROVIDER",
                errorType: code === "ok" ? undefined : code,
              }),
          },
        ),
      (state) => (state.status === "sent" ? "ok" : state.status.toUpperCase()),
    );
  } catch {
    // Even an unexpected failure gives the same answer (BR21.9); observe already logged it.
    return { status: "sent", message: ACCOUNT_MESSAGES.recoverySent, values: { email } };
  }
}
