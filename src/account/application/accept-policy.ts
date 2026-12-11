// Account application: "Continuar" in "Antes de começar" (F3; BR21.4, BR21.5). The person accepts
// exactly the versions shown on the screen:
// - first access (no profile yet: Google, recovery, or an old form acceptance): the activation of
//   BR21.3 with the acceptance of this moment, channel before-you-start;
// - a new version (profile already there): a new PolicyAcceptance.
// When the current versions changed with the screen open, it refuses without writing (NFR9.33).
// Runs inside the person's transaction with the live session.
import type { CurrentVersions } from "@/account/legal/catalog";
import { acceptanceOnContinue } from "@/account/domain/policy-acceptance";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok } from "@/shared-kernel/result";
import {
  type ActivatePersonDeps,
  type ActivationIdentity,
  activatePerson,
} from "./activate-person";

export interface AcceptPolicyInput {
  policyVersion: unknown;
  termsVersion: unknown;
  accepted: unknown;
}

export interface AcceptPolicyDeps extends ActivatePersonDeps {
  current: CurrentVersions;
}

export async function acceptPolicy(
  input: AcceptPolicyInput,
  identity: ActivationIdentity,
  deps: AcceptPolicyDeps,
): Promise<Result<{ activated: boolean }>> {
  const now = deps.now ?? (() => new Date());
  const acceptance = acceptanceOnContinue(input, deps.current, now());
  if (!acceptance.ok) return acceptance;

  const profile = await deps.profiles.findByPersonId(identity.personId);
  if (!profile) {
    const activation = await activatePerson(identity, acceptance.value, deps);
    if (!activation.ok) return activation;
    return ok({ activated: activation.value.activated });
  }
  await deps.acceptances.insert(identity.personId, acceptance.value);
  return ok({ activated: false });
}
