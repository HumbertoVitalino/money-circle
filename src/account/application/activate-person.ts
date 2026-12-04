// Account application: the first valid entry activates the person exactly once (BR1.8, NFR9.3).
// Runs inside the person's transaction: only the call that wrote the profile writes the
// acceptance and publishes AccountActivated, whose subscribers (Organizers, then Categories) run
// in the same transaction. Any failure rolls everything back and the next entry repeats it.
//
// U7 (BR21.3): the activation requires the acceptance of the current versions, written in the same
// operation as the profile and AccountActivated: the SignupAcceptance of the form (channel
// signup-form, only from the confirmation of that sign-up, BR21.25) or the acceptance given on
// "Antes de começar" (channel before-you-start). Without it, nothing is activated.
import type { CurrentPersonV1 } from "@/account/contracts/account-port.v1";
import type { NewPolicyAcceptance } from "@/account/domain/policy-acceptance";
import { displayNameForActivation, normalizeEmail } from "@/account/domain/registration";
import type { PolicyAcceptanceRepository } from "@/account/infrastructure/policy-acceptance-repository";
import type { UserProfileRepository } from "@/account/infrastructure/user-profile-repository";
import { createEvent, type AccountActivatedV1 } from "@/platform/events/events.v1";
import type { Result } from "@/shared-kernel/contracts/result.v1";
import { ok } from "@/shared-kernel/result";

export interface ActivationIdentity {
  personId: string;
  verifiedEmail: string;
  /** The display name typed at sign-up (kept by the auth provider with the credential). */
  displayName: string | null;
}

export interface ActivatePersonDeps {
  profiles: UserProfileRepository;
  /** U7: the acceptance is written with the profile (BR21.3). */
  acceptances: PolicyAcceptanceRepository;
  publish: (event: AccountActivatedV1) => Promise<void>;
  now?: () => Date;
}

export async function activatePerson(
  identity: ActivationIdentity,
  acceptance: NewPolicyAcceptance,
  deps: ActivatePersonDeps,
): Promise<Result<{ activated: boolean; person: CurrentPersonV1 }>> {
  const now = deps.now ?? (() => new Date());
  const email = normalizeEmail(identity.verifiedEmail);
  const displayName = displayNameForActivation(identity.displayName, email);

  const wrote = await deps.profiles.insertActivated({
    personId: identity.personId,
    displayName,
    email,
    activatedAt: now(),
  });
  if (wrote) {
    // The acceptance references the profile, so it comes right after it (BR21.3).
    await deps.acceptances.insert(identity.personId, acceptance);
    await deps.publish(createEvent("AccountActivated", { personId: identity.personId }, now));
  }

  const stored = await deps.profiles.findByPersonId(identity.personId);
  return ok({
    activated: wrote,
    person: {
      personId: identity.personId,
      displayName: stored?.displayName ?? displayName,
      verifiedEmail: stored?.email ?? email,
    },
  });
}
