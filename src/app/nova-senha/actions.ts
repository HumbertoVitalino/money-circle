"use server";

// "Salvar" of "Criar nova senha" (F4.4, BR21.11). On success, goes to Início with
// "Senha alterada."; a person still without profile is taken by the proxy to "Antes de começar".
import { redirect } from "next/navigation";
import { requestMeta } from "@/app/_server/request";
import { ACCOUNT_MESSAGES } from "@/app/account-messages";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { observe } from "@/platform/log/observe";
import { handleSavePassword, type NewPasswordState } from "./new-password";

export async function savePassword(
  _previous: NewPasswordState,
  form: FormData,
): Promise<NewPasswordState> {
  const value = form.get("password");
  const password = typeof value === "string" ? value.slice(0, 500) : "";
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  let state: NewPasswordState;
  try {
    state = await observe(
      "auth.password_update",
      meta.correlationId,
      () => handleSavePassword({ password }, { jar, meta }),
      (result) => (result.status === "saved" ? "ok" : result.status.toUpperCase()),
    );
  } catch {
    state = { status: "unavailable", message: ACCOUNT_MESSAGES.unavailable };
  }
  if (state.status === "saved") redirect("/inicio?aviso=senha-alterada");
  return state;
}
