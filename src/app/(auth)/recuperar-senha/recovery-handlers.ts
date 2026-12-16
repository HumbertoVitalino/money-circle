// T2 "Recuperar senha", server side (F4; BR21.9, BR21.20, security-design §5). The answer is the
// same whether the email has an account or not, the limit was reached or the provider failed.
// The link of the email template opens /auth/recuperar?token_hash=…, without PKCE, so it works
// in another browser or device.
import type { SupabaseClient } from "@supabase/supabase-js";
import { requestPasswordRecovery } from "@/account/application/request-password-recovery";
import { ACCOUNT_MESSAGES } from "@/app/account-messages";
import type { RequestMeta } from "@/app/_server/request";
import type { CookieJar } from "@/platform/auth/cookies";
import { createAuthClient } from "@/platform/auth/supabase-server";
import { appOrigin, isSameOrigin } from "@/platform/http/origin";
import { createRateLimiter, type RateLimiter } from "@/platform/rate-limit/limiter";
import { fieldMessage } from "../messages";

export interface RecoveryFormState {
  status: "idle" | "sent" | "invalid" | "forbidden";
  message?: string;
  fieldErrors?: { email?: string };
  values: { email: string };
}

export interface RecoveryDeps {
  jar: CookieJar;
  meta: RequestMeta;
  limiter?: Pick<RateLimiter, "allowRecovery">;
  client?: SupabaseClient;
  /** Receives only an error code or "ok" (NFR13.15). */
  report?: (outcome: string) => void;
}

export async function handleRequestRecovery(
  input: { email: string },
  deps: RecoveryDeps,
): Promise<RecoveryFormState> {
  const values = { email: input.email };
  if (!isSameOrigin(deps.meta.origin)) {
    return { status: "forbidden", message: ACCOUNT_MESSAGES.forbidden, values };
  }
  const result = await requestPasswordRecovery(
    { email: input.email },
    {
      limiter: deps.limiter ?? createRateLimiter(),
      sendRecoveryEmail: async (email) => {
        const client = deps.client ?? createAuthClient(deps.jar);
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: `${appOrigin()}/auth/recuperar`,
        });
        return error ? { errorCode: error.code ?? `status_${error.status ?? "unknown"}` } : {};
      },
      report: deps.report,
    },
  );
  if (!result.ok) {
    const field = result.error.fields?.[0];
    return { status: "invalid", fieldErrors: { email: fieldMessage(field?.reason) }, values };
  }
  return { status: "sent", message: ACCOUNT_MESSAGES.recoverySent, values };
}
