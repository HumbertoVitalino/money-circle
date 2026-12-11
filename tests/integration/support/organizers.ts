import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  arrangePersonalSpace,
  asPerson,
  createAuthUser,
  type PersonalSpace,
  type Sql,
  type TestPerson,
} from "./db";

// U3 arrangements against the local Supabase: people with a name, shared organizers created
// through the restricted function, members and invitations. Rows that U3 itself does not let
// a person write directly are arranged by the migration owner (`admin`).

export interface NamedPerson extends TestPerson {
  name: string;
  space: PersonalSpace;
}

/** A confirmed person with her profile, personal space and display name `name`. */
export async function arrangeNamedPerson(
  appServer: Sql,
  admin: Sql,
  prefix: string,
  name: string,
): Promise<NamedPerson> {
  const person = await createAuthUser(prefix, name);
  const space = await arrangePersonalSpace(appServer, person);
  await admin`update app.user_profile set display_name = ${name} where person_id = ${person.id}`;
  await admin`update app.membership set display_name = ${name}
              where person_id = ${person.id} and status = 'active'`;
  return { ...person, name, space };
}

export interface SharedOrganizer {
  organizerId: string;
  ownerMembershipId: string;
}

/** A shared organizer created by `owner` through app.create_shared_organizer (BR9.1). */
export async function arrangeShared(
  appServer: Sql,
  owner: TestPerson,
  name = "Casa",
): Promise<SharedOrganizer> {
  const organizerId = await asPerson(appServer, owner.id, async (tx) => {
    const [row] = await tx<{ id: string }[]>`select app.create_shared_organizer(${name}) as id`;
    return row!.id;
  });
  const membershipId = await asPerson(appServer, owner.id, async (tx) => {
    const [row] = await tx<{ id: string }[]>`
      select id from app.membership
      where organizer_id = ${organizerId} and person_id = ${owner.id} and status = 'active'`;
    return row!.id;
  });
  return { organizerId, ownerMembershipId: membershipId };
}

/** An active member, inserted by the migration owner (the name comes from the trigger). */
export async function arrangeMember(
  admin: Sql,
  organizerId: string,
  person: TestPerson,
  joinedAt?: Date,
): Promise<string> {
  const id = randomUUID();
  await admin`insert into app.membership (id, organizer_id, person_id, role, status, joined_at)
              values (${id}, ${organizerId}, ${person.id}, 'member', 'active',
                      ${joinedAt ?? new Date()})`;
  return id;
}

export interface ArrangedInvitation {
  invitationId: string;
  code: string;
  tokenHash: string;
}

export function newInviteCode(): { code: string; tokenHash: string } {
  const code = randomBytes(32).toString("base64url");
  return { code, tokenHash: createHash("sha256").update(code).digest("hex") };
}

/** A pending invitation written by the migration owner; `expired` puts both dates in the past. */
export async function arrangeInvitation(
  admin: Sql,
  input: {
    organizerId: string;
    invitedByMembershipId: string;
    email: string;
    expired?: boolean;
  },
): Promise<ArrangedInvitation> {
  const { code, tokenHash } = newInviteCode();
  const invitationId = randomUUID();
  const offset = input.expired ? "8 days" : "0 days";
  await admin`insert into app.invitation (id, organizer_id, invited_email, invited_by_membership_id,
                                         token_hash, sent_at, expires_at)
              values (${invitationId}, ${input.organizerId}, ${input.email.toLowerCase()},
                      ${input.invitedByMembershipId}, ${tokenHash},
                      now() - ${offset}::interval,
                      now() - ${offset}::interval + interval '7 days')`;
  return { invitationId, code, tokenHash };
}

/** Deletes the transactions of an organizer, standing in for the Ledger cleanup of U4. */
export async function deleteTransactionsOf(admin: Sql, organizerId: string): Promise<void> {
  await admin`delete from app.transaction where organizer_id = ${organizerId}`;
}
