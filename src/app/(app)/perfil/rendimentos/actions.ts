"use server";

// Server Actions of Perfil > Rendimentos (intent 261206, U1). Thin wrappers over
// income-source-handlers.ts with the request facts and the validated identity of the session
// cookies. Identifiers travel in the body of the action, never in the address (NFR7.6).
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import { revalidateBalance } from "@/app/_server/revalidate-balance";
import type {
  IncomeSourceV1,
  MonthIncomeChangeV1,
  NewOneOffIncomeV1,
  OneOffIncomeV1,
} from "@/personal-income/contracts/personal-income-port.v1";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "../../app-handlers";
import {
  handleAddOneOff,
  handleChangeIncomeSource,
  handleClearAdjustment,
  handleCreateIncomeSource,
  handleDeleteIncomeSource,
  handleEndIncomeSource,
  handleRemoveOneOff,
  handleSaveMonthIncome,
  type MonthSaveResult,
} from "./income-source-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

/** A change of income changes the Divisão of the open months (BR2.6): both screens reload. */
function changed<R extends ActionResult<unknown>>(result: R): R {
  if (result.ok) {
    revalidatePath("/perfil/rendimentos");
    revalidatePath("/divisao");
    // Intent 261206, U4 (NFR9.1): the income enters the balance of every month it covers.
    revalidateBalance();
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

/** U2 F2, F3: [Salvar] of R4, every changed line at once (BR1.8). */
export async function saveMonthIncomeAction(input: {
  month: string;
  lines: MonthIncomeChangeV1[];
}): Promise<MonthSaveResult> {
  return changed(await handleSaveMonthIncome(input, await deps()));
}

/** U2 F3: "Voltar ao padrão" on its own (BR1.4). */
export async function clearAdjustmentAction(input: {
  sourceId: string;
  month: string;
}): Promise<ActionResult<void>> {
  return changed(await handleClearAdjustment(input, await deps()));
}

/** U2 F4: [Salvar] of R5. */
export async function addOneOffAction(
  input: NewOneOffIncomeV1,
): Promise<ActionResult<OneOffIncomeV1>> {
  return changed(await handleAddOneOff(input, await deps()));
}

/** U2 F5: [Excluir] of a one-off income. */
export async function removeOneOffAction(input: { oneOffId: string }): Promise<ActionResult<void>> {
  return changed(await handleRemoveOneOff(input, await deps()));
}
