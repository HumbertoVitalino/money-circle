"use server";

// Server Actions of the U7 Perfil items (F6–F8), also used on "Antes de começar". Thin wrappers
// over account-handlers.ts with the request facts and the validated identity of the cookies.
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "../app-handlers";
import { handleDeleteAccount, handleSetTheme, handleSignOut } from "./account-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

/** F6 "Sair": the client then goes to "Entrar". */
export async function signOutAction(): Promise<ActionResult<null>> {
  return handleSignOut(await deps());
}

/** F7 "Tema": the class on <html> changes on the next render of the layout. */
export async function setThemeAction(input: { theme: string }) {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  const result = await handleSetTheme(input, { meta, jar });
  if (result.ok) revalidatePath("/", "layout");
  return result;
}

/**
 * Intent 261214 (FR4.2, NFR9): the theme button as a form, for a page without JavaScript. The same
 * check of origin and value as `setThemeAction`, and no session, because the choice only lives in
 * the cookie of this browser. A refused choice changes nothing: the page answers in the same theme.
 */
export async function setThemeFormAction(form: FormData): Promise<void> {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  const result = await handleSetTheme({ theme: form.get("theme") }, { meta, jar });
  if (result.ok) revalidatePath("/", "layout");
}

/** F8 "Excluir conta": on success the client goes to "Entrar" with "Sua conta foi excluída.". */
export async function deleteAccountAction(input: {
  confirmation: string;
}): Promise<ActionResult<{ deleted: boolean }>> {
  return handleDeleteAccount(input, await deps());
}
