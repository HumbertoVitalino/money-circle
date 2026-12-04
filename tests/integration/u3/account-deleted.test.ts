import { afterAll, describe, expect, it } from "vitest";
import { closeDatabase } from "@/platform/db/client";
import { type PersonSession, withPersonTransaction } from "@/platform/db/person-transaction";
import { createEvent } from "@/platform/events/events.v1";
import { eventBus } from "@/platform/events/registry";
import { adminSql, appServerSql } from "../support/db";
import {
  arrangeInvitation,
  arrangeMember,
  arrangeNamedPerson,
  arrangeShared,
  deleteTransactionsOf,
} from "../support/organizers";

// F9, BR12.2, NFR7.7, NFR7.9, NFR9.12: the reaction of Organizers (U3) to AccountDeleted,
// published through the U1 mechanism (the real registry, in the person's transaction), without
// the account deletion of U7.
const admin = adminSql();
const appServer = appServerSql();

afterAll(async () => {
  await closeDatabase();
});

async function arrangeAccount() {
  const ana = await arrangeNamedPerson(appServer, admin, "a", "Ana");
  const beto = await arrangeNamedPerson(appServer, admin, "b", "Beto");
  const caio = await arrangeNamedPerson(appServer, admin, "c", "Caio");
  // Until U4 the transactions are deleted by the migration owner, in the role of the Ledger.
  await deleteTransactionsOf(admin, ana.space.organizerId);

  const casa = await arrangeShared(appServer, ana, "Casa");
  const betoInCasa = await arrangeMember(admin, casa.organizerId, beto, new Date("2026-01-01"));
  await arrangeMember(admin, casa.organizerId, caio, new Date("2026-02-01"));
  const viagem = await arrangeShared(appServer, ana, "Viagem");
  await admin`insert into app.category (organizer_id, name, kind, is_default, sort_order)
              values (${viagem.organizerId}, 'Passagens', 'expense', true, 0)`;
  const festa = await arrangeShared(appServer, beto, "Festa");
  const anaInFesta = await arrangeMember(admin, festa.organizerId, ana);
  await arrangeInvitation(admin, {
    organizerId: casa.organizerId,
    invitedByMembershipId: casa.ownerMembershipId,
    email: `outra-${ana.id}@teste.local`,
  });
  const [anaInCasa] = await admin`select id from app.membership
                                  where organizer_id = ${casa.organizerId} and person_id = ${ana.id}`;
  const otherOrganizer = await arrangeShared(appServer, caio, "Outro");
  await arrangeInvitation(admin, {
    organizerId: otherOrganizer.organizerId,
    invitedByMembershipId: otherOrganizer.ownerMembershipId,
    email: ana.email,
  });
  return {
    ana,
    beto,
    casa,
    viagem,
    festa,
    betoInCasa,
    anaInFesta,
    anaInCasa: anaInCasa!.id as string,
  };
}

const publishAccountDeleted = (session: PersonSession) =>
  withPersonTransaction(session, (tx) =>
    eventBus.publish(tx, createEvent("AccountDeleted", { personId: session.personId })),
  );

describe("AccountDeleted, Organizers (U3)", () => {
  it("deletes Pessoal and the organizers where she was alone, hands over and anonymizes the rest", async () => {
    const a = await arrangeAccount();
    await publishAccountDeleted(a.ana);

    for (const organizerId of [a.ana.space.organizerId, a.viagem.organizerId]) {
      expect(await admin`select 1 from app.organizer where id = ${organizerId}`).toHaveLength(0);
      expect(
        await admin`select 1 from app.category where organizer_id = ${organizerId}`,
      ).toHaveLength(0);
    }
    // Casa goes to the oldest active member.
    const [owner] = await admin`select id from app.membership
                                where organizer_id = ${a.casa.organizerId} and role = 'owner' and status = 'active'`;
    expect(owner?.id).toBe(a.betoInCasa);
    // Her memberships keep no personal data (NFR7.9).
    const ended =
      await admin`select person_id, display_name, last_used_at, status from app.membership
                              where id in (${a.anaInCasa}, ${a.anaInFesta})`;
    expect(ended).toEqual([
      { person_id: null, display_name: null, last_used_at: null, status: "ended" },
      { person_id: null, display_name: null, last_used_at: null, status: "ended" },
    ]);
    expect(await admin`select 1 from app.membership where person_id = ${a.ana.id}`).toHaveLength(0);
    // No invitation to her email is left anywhere (NFR7.7); others' invitations stay.
    expect(
      await admin`select 1 from app.invitation where invited_email = ${a.ana.email}`,
    ).toHaveLength(0);
    expect(
      await admin`select 1 from app.invitation where organizer_id = ${a.casa.organizerId}`,
    ).toHaveLength(1);
    // Festa is untouched apart from her membership.
    expect(await admin`select 1 from app.organizer where id = ${a.festa.organizerId}`).toHaveLength(
      1,
    );
  });

  it("is undone whole when something fails later in the same transaction (NFR9.12)", async () => {
    const a = await arrangeAccount();
    await expect(
      withPersonTransaction(a.ana, async (tx) => {
        await eventBus.publish(tx, createEvent("AccountDeleted", { personId: a.ana.id }));
        throw new Error("the account deletion failed afterwards");
      }),
    ).rejects.toThrow("failed afterwards");
    expect(
      await admin`select 1 from app.organizer where id = ${a.ana.space.organizerId}`,
    ).toHaveLength(1);
    const [membership] =
      await admin`select status, person_id from app.membership where id = ${a.anaInCasa}`;
    expect(membership).toEqual({ status: "active", person_id: a.ana.id });
  });

  it("finds nothing to do when published again, and ends without error (NFR9.12)", async () => {
    const a = await arrangeAccount();
    await publishAccountDeleted(a.ana);
    await publishAccountDeleted(a.ana);
    expect(await admin`select 1 from app.membership where person_id = ${a.ana.id}`).toHaveLength(0);
  });

  it("refuses an AccountDeleted published in another person's transaction", async () => {
    const a = await arrangeAccount();
    await expect(
      withPersonTransaction(a.beto, (tx) =>
        eventBus.publish(tx, createEvent("AccountDeleted", { personId: a.ana.id })),
      ),
    ).rejects.toThrow();
    expect(
      await admin`select 1 from app.organizer where id = ${a.ana.space.organizerId}`,
    ).toHaveLength(1);
  });
});
