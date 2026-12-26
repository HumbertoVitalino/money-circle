"use server";

// Server Actions of the guided steps and of the card "Primeiros passos" (intent 261220). Thin
// wrappers over onboarding-handlers.ts with the request facts and the validated identity of the
// session cookies.
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import { revalidateBalance } from "@/app/_server/revalidate-balance";
import type { UsageMode } from "@/onboarding/domain/first-steps";
import type { OrganizerCreated } from "@/organizers/application/manage-organizers";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "./app-handlers";
import {
  handleChooseUsage,
  handleCreateFirstOrganizer,
  handleDismissFirstSteps,
} from "./onboarding-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

export async function chooseUsageAction(input: { mode: UsageMode }): Promise<ActionResult<void>> {
  const result = await handleChooseUsage(input, await deps());
  if (result.ok) revalidatePath("/painel");
  return result;
}

/**
 * FR2.1, FR5.6: creating an organizer in the guided steps also makes the choice "Com outra
 * pessoa", so someone who started alone goes on with the steps of two people. The organizer is
 * what decides the path: if only the choice fails, it is logged and the steps go on just the same.
 */
export async function createFirstOrganizerAction(input: {
  name: string;
}): Promise<ActionResult<OrganizerCreated>> {
  const context = await deps();
  const created = await handleCreateFirstOrganizer(input, context);
  if (created.ok) {
    await handleChooseUsage({ mode: "shared" }, context);
    // The new organizer is the current one, as after "Criar organizador" of the switcher.
    revalidatePath("/inicio");
    revalidatePath("/membros");
    revalidatePath("/perfil/categorias");
    revalidateBalance();
  }
  return created;
}

export async function dismissFirstStepsAction(): Promise<ActionResult<void>> {
  const result = await handleDismissFirstSteps(await deps());
  if (result.ok) revalidatePath("/painel");
  return result;
}
