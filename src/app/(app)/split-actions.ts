"use server";

// Server Actions of the Divisão (U6). Thin wrappers over split-handlers.ts with the request facts
// and the validated identity of the session cookies. The month, the amount and the ids travel in
// the body of the action, never in a log or an address other than "?mes=" (NFR7.14).
import { revalidatePath } from "next/cache";
import { requestMeta } from "@/app/_server/request";
import type { SplitView } from "@/income-split/application/read-split";
import type { IncomeVisibility } from "@/income-split/domain/income";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "./app-handlers";
import {
  handleChooseVisibility,
  handleSaveIncome,
  handleSplitMonth,
  handleWithdrawConsent,
} from "./split-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

/** The home's pending-income band and the Divisão must not show the old state. */
function changed<T>(result: ActionResult<T>): ActionResult<T> {
  if (result.ok) {
    revalidatePath("/divisao");
    revalidatePath("/inicio");
  }
  return result;
}

export async function splitMonthAction(input: {
  organizerId: string;
  month: string;
}): Promise<ActionResult<SplitView>> {
  return handleSplitMonth(input, await deps());
}

export async function saveIncomeAction(input: {
  organizerId: string;
  month: string;
  amountCents: number;
  visibility?: IncomeVisibility;
  acceptConsent?: boolean;
}): Promise<ActionResult<{ month: string; amountCents: number; visibility: IncomeVisibility }>> {
  return changed(await handleSaveIncome(input, await deps()));
}

export async function chooseVisibilityAction(input: {
  organizerId: string;
  visibility: IncomeVisibility;
}): Promise<ActionResult<{ visibility: IncomeVisibility }>> {
  return changed(await handleChooseVisibility(input, await deps()));
}

export async function withdrawConsentAction(input: {
  organizerId: string;
}): Promise<ActionResult<{ frozenMonths: number }>> {
  return changed(await handleWithdrawConsent(input, await deps()));
}
