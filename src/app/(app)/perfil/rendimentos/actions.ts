"use server";

// Server Actions of Perfil > Rendimentos (intent 261206, U1). Thin wrappers over
// income-source-handlers.ts with the request facts and the validated identity of the session
// cookies. Identifiers travel in the body of the action, never in the address (NFR7.6).
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import type { IncomeSourceV1 } from "@/personal-income/contracts/personal-income-port.v1";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "../../app-handlers";
import {
  handleChangeIncomeSource,
  handleCreateIncomeSource,
  handleDeleteIncomeSource,
  handleEndIncomeSource,
} from "./income-source-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

/** A change of income changes the Divisão of the open months (BR2.6): both screens reload. */
function changed<T>(result: ActionResult<T>): ActionResult<T> {
  if (result.ok) {
    revalidatePath("/perfil/rendimentos");
    revalidatePath("/divisao");
  }
  return result;
}

export async function createIncomeSourceAction(input: {
  name: string;
  defaultCents: number;
  startMonth: string;
}): Promise<ActionResult<IncomeSourceV1>> {
  return changed(await handleCreateIncomeSource(input, await deps()));
}

export async function changeIncomeSourceAction(input: {
  sourceId: string;
  defaultCents: number;
}): Promise<ActionResult<IncomeSourceV1>> {
  return changed(await handleChangeIncomeSource(input, await deps()));
}

export async function endIncomeSourceAction(input: {
  sourceId: string;
  fromMonth: string;
}): Promise<ActionResult<void>> {
  return changed(await handleEndIncomeSource(input, await deps()));
}

export async function deleteIncomeSourceAction(input: {
  sourceId: string;
}): Promise<ActionResult<void>> {
  return changed(await handleDeleteIncomeSource(input, await deps()));
}
