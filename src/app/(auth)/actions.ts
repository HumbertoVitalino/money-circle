"use server";

// Server Actions of the sign-up and sign-in screens. Each one checks the origin (in the proxy
// and again in the handler), runs the handler with the server-written cookies, logs the request
// without personal data and records the metric after the response.
import { redirect } from "next/navigation";
import { inviteCodeFrom } from "@/app/convite/invite-cookie";
import { requestMeta } from "@/app/_server/request";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { observe, UnexpectedError } from "@/platform/log/observe";
import {
  type AuthFormState,
  handleResend,
  handleSignIn,
  handleSignUp,
  outcomeOfAuth,
} from "./auth-handlers";
import { AUTH_MESSAGES } from "./messages";

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.slice(0, 500) : "";
}

async function run(
  route: string,
  values: AuthFormState["values"],
  handler: (deps: {
    jar: Awaited<ReturnType<typeof nextCookieJar>>;
    meta: Awaited<ReturnType<typeof requestMeta>>;
  }) => Promise<AuthFormState>,
): Promise<AuthFormState> {
  const meta = await requestMeta();
  const jar = await nextCookieJar();
  try {
    return await observe(route, meta.correlationId, () => handler({ jar, meta }), outcomeOfAuth);
  } catch (error) {
    const correlationId =
      error instanceof UnexpectedError ? error.correlationId : meta.correlationId;
    return {
      status: "unavailable",
      message: `${AUTH_MESSAGES.unavailable} Código: ${correlationId}`,
      values,
    };
  }
}

export async function signUp(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const input = {
    email: text(form, "email"),
    password: text(form, "password"),
    displayName: text(form, "displayName"),
    // U7 (BR21.2): the checkbox posts "on" only when ticked; the server checks it again.
    accepted: form.get("accepted") === "on",
  };
  // BR10.6: with an invitation in progress, the confirmation email brings the person back to it.
  return run("action:signUp", { email: input.email, displayName: input.displayName }, (deps) =>
    handleSignUp(input, { ...deps, inviteCode: inviteCodeFrom(deps.jar) }),
  );
}

export async function signIn(_previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const input = { email: text(form, "email"), password: text(form, "password") };
  let invited = false;
  const state = await run("action:signIn", { email: input.email }, (deps) => {
    invited = inviteCodeFrom(deps.jar) !== null;
    return handleSignIn(input, deps);
  });
  // BR10.6: after signing in, the invitation followed is accepted without asking for the link.
  // U7 (BR21.4): otherwise the panel (intent 261206, U4), or "Antes de começar" while the
  // acceptance is pending.
  if (state.status === "signed_in") redirect(invited ? "/convite" : (state.landing ?? "/painel"));
  return state;
}

export async function resendConfirmation(
  _previous: AuthFormState,
  form: FormData,
): Promise<AuthFormState> {
  const input = { email: text(form, "email") };
  return run("action:resendConfirmation", { email: input.email }, (deps) =>
    handleResend(input, { ...deps, inviteCode: inviteCodeFrom(deps.jar) }),
  );
}
