import { describe, expect, it } from "vitest";
import { createEvent, type DomainEventV1 } from "@/platform/events/events.v1";
import { inMemoryRepositories } from "@/testing/in-memory";
import { ANA, addMember, BETO, CAIO, createWorld, type World } from "@/testing/organizers-harness";
import { createOrganizer } from "./manage-organizers";
import { onAccountDeleted } from "./on-account-deleted";

async function shared(world: World, owner: string, name: string) {
  const created = await createOrganizer({ name }, { run: world.runFor(owner) });
  if (!created.ok) throw new Error("setup failed");
  return created.value.organizerId;
}

function react(world: World, personId: string, published: DomainEventV1[] = []) {
  const repos = inMemoryRepositories(world.store, personId);
  return onAccountDeleted(createEvent("AccountDeleted", { personId: ANA }), {
    organizers: repos.organizers,
    memberships: repos.memberships,
    invitations: repos.invitations,
    publish: async (event) => {
      published.push(event);
      // Categories (U2) runs here, while the person is still the active owner.
      if (event.type === "OrganizerDeleted")
        await repos.categories.deleteByOrganizer(event.organizerId);
    },
  });
}

describe("onAccountDeleted (F9, BR12.2)", () => {
  it("deletes the organizers where she is alone, hands over the others and ends her memberships", async () => {
    const world = await createWorld();
    const personal = world.personalOf(ANA);
    const casa = await shared(world, ANA, "Casa");
    const beto = addMember(world, casa, BETO, 1_000);
    addMember(world, casa, CAIO, 2_000);
    const viagem = await shared(world, ANA, "Viagem");
    const festa = await shared(world, BETO, "Festa");
    const anaInFesta = addMember(world, festa, ANA, 3_000);
    world.store.invitations.push({
      invitationId: crypto.randomUUID(),
      organizerId: festa,
      invitedEmail: "ana@exemplo.com",
      invitedByMembershipId: world.store.memberships.find(
        (m) => m.organizerId === festa && m.role === "owner",
      )!.id,
      tokenHash: "c".repeat(64),
      sentAt: new Date(),
      expiresAt: new Date(Date.now() + 86_400_000),
    });

    const published: DomainEventV1[] = [];
    await react(world, ANA, published);

    // The personal organizer and Viagem, where she was the only participant, are gone.
    for (const gone of [personal, viagem]) {
      expect(world.store.organizers.some((o) => o.id === gone)).toBe(false);
      expect(world.store.categories.some((c) => c.organizerId === gone)).toBe(false);
    }
    // Casa goes to the oldest active member (Beto); Ana is an ex-member there and in Festa.
    expect(world.store.memberships.find((m) => m.id === beto)).toMatchObject({ role: "owner" });
    const anaMemberships = world.store.memberships.filter(
      (m) => m.organizerId === casa || m.id === anaInFesta,
    );
    expect(anaMemberships.filter((m) => m.personId === ANA)).toEqual([]);
    expect(world.store.memberships.find((m) => m.id === anaInFesta)).toMatchObject({
      status: "ended",
      displayName: null,
      personId: null,
    });
    // Her pending invitations are gone (NFR7.7).
    expect(world.store.invitations.some((i) => i.invitedEmail === "ana@exemplo.com")).toBe(false);

    expect(published.map((e) => [e.type, "reason" in e ? e.reason : null])).toEqual(
      expect.arrayContaining([
        ["OrganizerDeleted", "account-deleted"],
        ["MembershipEnded", "account-deleted"],
      ]),
    );
    expect(published.filter((e) => e.type === "OrganizerDeleted")).toHaveLength(2);
    expect(published.filter((e) => e.type === "MembershipEnded")).toHaveLength(2);
  });

  it("intent 261206, U4: at the end deletes only her rows of the exits, and her own deletion writes none (contract 15, step 5)", async () => {
    const world = await createWorld();
    const casa = await shared(world, BETO, "Casa");
    const viagem = await shared(world, CAIO, "Viagem");
    addMember(world, casa, ANA, 1_000);
    world.store.membershipExits.push(
      {
        membershipId: crypto.randomUUID(),
        personId: ANA,
        organizerId: viagem,
        endedMonth: "2026-10",
      },
      {
        membershipId: crypto.randomUUID(),
        personId: BETO,
        organizerId: viagem,
        endedMonth: "2026-09",
      },
    );

    await react(world, ANA);

    // Ana's membership in Casa ended with "account-deleted", which keeps no exit (Q1).
    expect(world.store.membershipExits.map((e) => e.personId)).toEqual([BETO]);
  });

  it("refuses to delete the exits outside the account deletion (42501)", async () => {
    const world = await createWorld();
    await expect(
      inMemoryRepositories(world.store, ANA).organizers.deleteMyExitsOnAccountDeletion(),
    ).rejects.toMatchObject({ code: "42501" });
  });

  it("finds nothing to do when published again, without error (NFR9.12)", async () => {
    const world = await createWorld();
    await react(world, ANA);
    const published: DomainEventV1[] = [];
    await react(world, ANA, published);
    expect(published).toEqual([]);
  });

  it("refuses an AccountDeleted of another person than the one of the transaction", async () => {
    const world = await createWorld();
    await expect(react(world, BETO)).rejects.toThrow("same person");
    expect(world.store.organizers.some((o) => o.id === world.personalOf(ANA))).toBe(true);
  });
});
