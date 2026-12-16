"use server";

// Server Actions of the VR/VA screen (intent 261206, U7: R14 and the "VR/VA" block of the panel).
// Thin wrappers over benefits-handlers.ts with the request facts and the validated identity of the
// session cookies. Identifiers travel in the body of the action, never in an address (NFR7.10).
import { revalidatePath } from "next/cache";
import type { BenefitUsageData } from "@/app/_server/benefits-use-cases";
import { requestMeta } from "@/app/_server/request";
import type { BenefitRechargePageV1, BenefitV1 } from "@/benefits/contracts/benefits-port.v1";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import type { ActionResult } from "../app-handlers";
import {
  handleArchiveBenefit,
  handleCreateBenefit,
  handleDeleteRecharge,
  handleLoadRecharges,
  handleLoadUsage,
  handleRecharge,
  handleRenameBenefit,
  handleRestoreBenefit,
} from "./benefits-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

/**
 * NFR9.4: the panel shows the "VR/VA" block and R14 the benefits; both are rendered again after
 * any change. A benefit never changes the person's balance (BR2.3), so the balance pages stay.
 */
function changed<T>(result: ActionResult<T>): ActionResult<T> {
  if (result.ok) {
    revalidatePath("/painel");
    revalidatePath("/vr-va");
  }
  return result;
}

export async function createBenefitAction(input: {
  kind: "vr" | "va";
  name: string;
}): Promise<ActionResult<BenefitV1>> {
  return changed(await handleCreateBenefit(input, await deps()));
}

export async function renameBenefitAction(input: {
  benefitId: string;
  name: string;
}): Promise<ActionResult<void>> {
  return changed(await handleRenameBenefit(input, await deps()));
}

export async function archiveBenefitAction(input: {
  benefitId: string;
}): Promise<ActionResult<void>> {
  return changed(await handleArchiveBenefit(input, await deps()));
}

export async function restoreBenefitAction(input: {
  benefitId: string;
}): Promise<ActionResult<void>> {
  return changed(await handleRestoreBenefit(input, await deps()));
}

export async function rechargeAction(input: {
  benefitId: string;
  amount: string;
  rechargedOn: string;
  idempotencyKey: string;
}): Promise<ActionResult<{ rechargeId: string }>> {
  return changed(await handleRecharge(input, await deps()));
}

export async function deleteRechargeAction(input: {
  benefitId: string;
  rechargeId: string;
}): Promise<ActionResult<void>> {
  return changed(await handleDeleteRecharge(input, await deps()));
}

/** F3: read only, a page of the recharges. */
export async function loadRechargesAction(input: {
  benefitId: string;
  cursor?: string | null;
}): Promise<ActionResult<BenefitRechargePageV1>> {
  return handleLoadRecharges(input, await deps());
}

/** F6: read only, "Onde gastei" of another month or benefit. */
export async function loadUsageAction(input: {
  benefitId: string;
  month: string;
}): Promise<ActionResult<BenefitUsageData>> {
  return handleLoadUsage(input, await deps());
}
