"use server";

// Server Actions of "Antes de começar" (F3). Thin wrappers over before-you-start-handlers.ts;
// "Sair" and "Excluir minha conta" reuse the Perfil actions. Intent 261220 (FR4.2): the answer
// also says where to go next, so an open invitation goes on to /convite instead of the panel.
import { requestMeta } from "@/app/_server/request";
import type { ActionResult } from "@/app/(app)/app-handlers";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import {
  handleAcceptPolicy,
  handleGiveUpSignup,
  type PolicyAccepted,
} from "./before-you-start-handlers";

async function deps() {
  const [meta, jar] = await Promise.all([requestMeta(), nextCookieJar()]);
  return { meta, jar, identity: await getIdentity(jar) };
}

export async function acceptPolicyAction(input: {
  policyVersion: string;
  termsVersion: string;
  accepted: boolean;
}): Promise<ActionResult<PolicyAccepted>> {
  return handleAcceptPolicy(input, await deps());
}

export async function giveUpSignupAction(): Promise<ActionResult<{ removed: boolean }>> {
  return handleGiveUpSignup(await deps());
}
