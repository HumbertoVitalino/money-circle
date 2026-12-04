// "Criar nova senha" (F4.4; BR21.11, security-design §5). In the recovery session, saves the new
// password, then ends the sessions of the other devices; this device stays connected. The old
// password stops working in the provider.
import type { SupabaseClient } from "@supabase/supabase-js";
import { validatePassword } from "@/account/domain/registration";
import { ACCOUNT_MESSAGES } from "@/app/account-messages";
import type { RequestMeta } from "@/app/_server/request";
import type { CookieJar } from "@/platform/auth/cookies";
import { getIdentity } from "@/platform/auth/identity";
import { createAuthClient } from "@/platform/auth/supabase-server";
import { isSameOrigin } from "@/platform/http/origin";
import { fieldMessage } from "../(auth)/messages";

export interface NewPasswordState {
  status: "idle" | "saved" | "invalid" | "forbidden" | "unauthenticated" | "unavailable";
  message?: string;
  fieldErrors?: { password?: string };
}

export interface NewPasswordDeps {
  jar: CookieJar;
  meta: RequestMeta;
  client?: SupabaseClient;
  /** Whether the cookies carry a valid session; the default validates them with the provider. */
  hasSession?: () => Promise<boolean>;
}

export const SAME_PASSWORD_MESSAGE = "Escolha uma senha diferente da atual.";

export async function handleSavePassword(
  input: { password: string },
  deps: NewPasswordDeps,
): Promise<NewPasswordState> {
  if (!isSameOrigin(deps.meta.origin)) {
    return { status: "forbidden", message: ACCOUNT_MESSAGES.forbidden };
  }
  const problem = validatePassword(input.password);
  if (problem) {
    return { status: "invalid", fieldErrors: { password: fieldMessage(problem.reason) } };
  }
  const hasSession = deps.hasSession ?? (async () => (await getIdentity(deps.jar)) !== null);
  if (!(await hasSession())) {
    return { status: "unauthenticated", message: ACCOUNT_MESSAGES.sessionEnded };
  }
  const client = deps.client ?? createAuthClient(deps.jar);
  try {
    const { error } = await client.auth.updateUser({ password: input.password });
    if (error?.code === "same_password") {
      return { status: "invalid", fieldErrors: { password: SAME_PASSWORD_MESSAGE } };
    }
    if (error?.code === "weak_password") {
      return { status: "invalid", fieldErrors: { password: fieldMessage("password.weak") } };
    }
    if (error) return { status: "unavailable", message: ACCOUNT_MESSAGES.unavailable };
    // BR21.11: the other devices are signed out; this one keeps its session.
    const { error: othersError } = await client.auth.signOut({ scope: "others" });
    if (othersError) return { status: "unavailable", message: ACCOUNT_MESSAGES.unavailable };
  } catch {
    return { status: "unavailable", message: ACCOUNT_MESSAGES.unavailable };
  }
  return { status: "saved", message: ACCOUNT_MESSAGES.passwordChanged };
}
