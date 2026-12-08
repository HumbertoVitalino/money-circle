"use server";

// Server Actions of the starting wealth and the welcome (intent 261206, U4; F2, F3). Thin wrappers
// over balance-handlers.ts with the request facts and the validated identity of the session
// cookies. The value travels only in the body of the action, never in a log or an address.
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import { revalidateBalance } from "@/app/_server/revalidate-balance";
import type { StartingWealthV1 } from "@/personal-balance/contracts/personal-balance-port.v1";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "./app-handlers";
import { handleDeferWelcome, handleSetStartingWealth } from "./balance-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

export async function setStartingWealthAction(input: {
  amountCents: number;
}): Promise<ActionResult<StartingWealthV1 & { created: boolean }>> {
  const result = await handleSetStartingWealth(input, await deps());
  if (result.ok) {
    revalidateBalance();
    revalidatePath("/perfil/rendimentos");
  }
  return result;
}

export async function deferWelcomeAction(): Promise<ActionResult<void>> {
  const result = await handleDeferWelcome(await deps());
  if (result.ok) revalidatePath("/painel");
  return result;
}
