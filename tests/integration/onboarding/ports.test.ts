import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAccountPort } from "@/account/application/account-port";
import { createUserProfileRepository } from "@/account/infrastructure/user-profile-repository";
import { createOrganizersPort } from "@/organizers/application/organizers-port";
import { createInvitationRepository } from "@/organizers/infrastructure/invitation-repository";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql } from "../support/db";
import {
  arrangeInvitation,
  arrangeNamedPerson,
  arrangeShared,
  type NamedPerson,
} from "../support/organizers";

// Intent 261220 (FR1.2, FR5.3, FR5.4): the additions to AccountPortV1 and OrganizersPortV1 over the
// local Supabase, through the application's own path (withPersonTransaction).
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let beto: NamedPerson;

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "ana", "Ana");
  beto = await arrangeNamedPerson(appServer, admin, "beto", "Beto");
});

afterAll(async () => {
  await closeDatabase();
});

const organizersOf = (tx: PersonTx, personId: string) =>
  createOrganizersPort({
    personId,
    organizers: createOrganizerRepository(tx),
    memberships: createMembershipRepository(tx),
    invitations: createInvitationRepository(tx),
  });
const accountOf = (tx: PersonTx, personId: string) =>
  createAccountPort({ personId, profiles: createUserProfileRepository(tx) });

describe("the usage choice and the dismissal (FR1.2, FR5.4)", () => {
  it("are written and read back by the same person, the dismissal only once", async () => {
    await withPersonTransaction(ana, async (tx) => {
      const account = accountOf(tx, ana.id);
      await account.setUsageMode("solo");
      await account.setUsageMode("shared");
      await account.dismissFirstSteps();
    });
    const read = () =>
      withPersonTransaction(ana, (tx) => accountOf(tx, ana.id).getFirstStepsState());
    const first = await read();
    expect(first).toEqual({
      ok: true,
      value: { usageMode: "shared", dismissedAt: expect.any(String) },
    });
    await withPersonTransaction(ana, (tx) => accountOf(tx, ana.id).dismissFirstSteps());
    expect(await read()).toEqual(first);
    expect(
      await withPersonTransaction(beto, (tx) => accountOf(tx, beto.id).getFirstStepsState()),
    ).toEqual({ ok: true, value: { usageMode: null, dismissedAt: null } });
  });
});

describe("listPendingInvitations (FR5.3, NFR2)", () => {
  it("answers only the valid ones, to an active member only, and deletes nothing", async () => {
    const casa = await arrangeShared(appServer, ana, "Casa");
    const base = {
      organizerId: casa.organizerId,
      invitedByMembershipId: casa.ownerMembershipId,
    };
    await arrangeInvitation(admin, {
      ...base,
      email: `velho-${randomUUID()}@teste.local`,
      expired: true,
    });
    const email = `novo-${randomUUID()}@teste.local`;
    const valid = await arrangeInvitation(admin, { ...base, email });

    const mine = await withPersonTransaction(ana, (tx) =>
      organizersOf(tx, ana.id).listPendingInvitations(casa.organizerId),
    );
    expect(mine).toEqual({
      ok: true,
      value: [{ invitationId: valid.invitationId, email, expiresAt: expect.any(String) }],
    });
    // Neither the code nor its hash leaves the database.
    expect(JSON.stringify(mine)).not.toContain(valid.tokenHash);
    expect(
      await withPersonTransaction(beto, (tx) =>
        organizersOf(tx, beto.id).listPendingInvitations(casa.organizerId),
      ),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(
      await admin`select 1 from app.invitation where organizer_id = ${casa.organizerId}`,
    ).toHaveLength(2);
  });
});
