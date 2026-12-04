// Composition of the U7 Account use cases for the screens and the operations script (server
// only). Every call opens the person's transaction for her live device session (NFR14.15) and
// builds the repositories over that `tx`; events are delivered in the same transaction through
// the registry, so the AccountDeleted reactions of U3 and of the cards run inside the deletion.
import { acceptPolicy, type AcceptPolicyInput } from "@/account/application/accept-policy";
import type { ActivationIdentity } from "@/account/application/activate-person";
import { deleteAccount } from "@/account/application/delete-account";
import { giveUpSignup } from "@/account/application/give-up-signup";
import { readPrivacy } from "@/account/application/read-privacy";
import { createAccountDeletionRepository } from "@/account/infrastructure/account-deletion-repository";
import {
  createPolicyAcceptanceRepository,
  type PolicyAcceptanceRecord,
} from "@/account/infrastructure/policy-acceptance-repository";
import { createUserProfileRepository } from "@/account/infrastructure/user-profile-repository";
import { currentVersions } from "@/account/legal/catalog";
import { type PersonSession, withPersonTransaction } from "@/platform/db/person-transaction";
import { eventBus } from "@/platform/events/registry";

/** F3 "Continuar": first access (activation) or a new version (BR21.4, BR21.5). */
export function acceptPolicyFor(
  identity: ActivationIdentity & PersonSession,
  input: AcceptPolicyInput,
  now: () => Date = () => new Date(),
) {
  return withPersonTransaction(identity, (tx) =>
    acceptPolicy(input, identity, {
      profiles: createUserProfileRepository(tx),
      acceptances: createPolicyAcceptanceRepository(tx),
      publish: (event) => eventBus.publish(tx, event),
      current: currentVersions(now()),
      now,
    }),
  );
}

/** F8 "Excluir conta": all or nothing, in the order of contract 5 (BR21.17, BR21.18). */
export function deleteAccountFor(session: PersonSession, input: { confirmation: unknown }) {
  return withPersonTransaction(session, (tx) =>
    deleteAccount(input, {
      personId: session.personId,
      deletion: createAccountDeletionRepository(tx),
      publish: (event) => eventBus.publish(tx, event),
    }),
  );
}

/** "Não quero criar a conta" (BR21.24). */
export function giveUpSignupFor(session: PersonSession) {
  return withPersonTransaction(session, (tx) =>
    giveUpSignup({
      personId: session.personId,
      profiles: createUserProfileRepository(tx),
      deletion: createAccountDeletionRepository(tx),
    }),
  );
}

/** "Privacidade e dados" (BR21.14); the contact email comes from the environment (Q4). */
export function readPrivacyFor(
  session: PersonSession,
  contactEmail: string | null = process.env.PRIVACY_CONTACT_EMAIL ?? null,
) {
  return withPersonTransaction(session, (tx) =>
    readPrivacy({
      personId: session.personId,
      acceptances: createPolicyAcceptanceRepository(tx),
      contactEmail,
    }),
  );
}

/** F3: whether the person already has a profile (new version) or not (first access). */
export function beforeYouStartFor(session: PersonSession): Promise<{ hasProfile: boolean }> {
  return withPersonTransaction(session, async (tx) => ({
    hasProfile: (await createUserProfileRepository(tx).findByPersonId(session.personId)) !== null,
  }));
}

/** The acceptance that counts, for the session_meta cookie of the proxy (security-design §2). */
export function latestAcceptanceFor(
  session: PersonSession,
): Promise<PolicyAcceptanceRecord | null> {
  return withPersonTransaction(session, (tx) =>
    createPolicyAcceptanceRepository(tx).findLatest(session.personId),
  );
}
