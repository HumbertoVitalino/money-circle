// Account application: the first sign-in after the email confirmation activates the person
// exactly once (BR1.8, NFR9.3). Runs inside the person's transaction: only the call that wrote
// the profile publishes AccountActivated, whose subscribers (Organizers, then Categories) run in
// the same transaction. Any failure rolls everything back and the next sign-in repeats it.
import type { CurrentPersonV1 } from "@/account/contracts/account-port.v1";
import { displayNameForActivation, normalizeEmail } from "@/account/domain/registration";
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
  publish: (event: AccountActivatedV1) => Promise<void>;
  now?: () => Date;
}

export async function activatePerson(
  identity: ActivationIdentity,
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
