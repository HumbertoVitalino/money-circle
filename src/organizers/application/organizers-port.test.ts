import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { createEvent } from "@/platform/events/events.v1";
import { activateInMemory } from "@/testing/activation-harness";
import { createInMemoryStore, inMemoryRepositories } from "@/testing/in-memory";
import { onAccountActivated } from "./on-account-activated";
import { createOrganizersPort } from "./organizers-port";

const ANA = "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const BETO = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";

async function setup() {
  const store = createInMemoryStore();
  await activateInMemory(store, {
    personId: ANA,
    verifiedEmail: "ana@exemplo.com",
    displayName: "Ana",
  });
  await activateInMemory(store, {
    personId: BETO,
    verifiedEmail: "beto@exemplo.com",
    displayName: "Beto",
  });
  const portFor = (personId: string) => {
    const repos = inMemoryRepositories(store, personId);
    return createOrganizersPort({
      personId,
      organizers: repos.organizers,
      memberships: repos.memberships,
      invitations: repos.invitations,
    });
  };
  const personalOf = (personId: string) =>
    store.organizers.find((o) => o.personalOwnerId === personId)?.id ?? "";
  return { store, portFor, personalOf };
}

describe("onAccountActivated (BR2.1)", () => {
  it("creates Pessoal with the person as owner and publishes OrganizerCreated", async () => {
    const store = createInMemoryStore();
    const repos = inMemoryRepositories(store, ANA);
    const publish = vi.fn(async () => {});
    const ids = ["0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d", "1c2d3e4f-5061-4b7c-9d8e-0f1a2b3c4d5e"];
    await onAccountActivated(createEvent("AccountActivated", { personId: ANA }), {
      organizers: repos.organizers,
      memberships: repos.memberships,
      publish,
      newId: () => ids.shift() ?? randomUUID(),
    });
    expect(store.organizers).toEqual([
      {
        id: "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
        name: "Pessoal",
        kind: "personal",
        personalOwnerId: ANA,
      },
    ]);
    expect(store.memberships[0]).toMatchObject({ personId: ANA, role: "owner", status: "active" });
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "OrganizerCreated",
        kind: "personal",
        organizerId: store.organizers[0]?.id,
      }),
    );
  });

  it("does nothing when the person already has a personal organizer (AC1.5.2)", async () => {
    const { store } = await setup();
    const repos = inMemoryRepositories(store, ANA);
    const publish = vi.fn(async () => {});
    await onAccountActivated(createEvent("AccountActivated", { personId: ANA }), {
      organizers: repos.organizers,
      memberships: repos.memberships,
      publish,
    });
    expect(store.organizers.filter((o) => o.personalOwnerId === ANA)).toHaveLength(1);
    expect(publish).not.toHaveBeenCalled();
  });
});

describe("OrganizersPort (BR2.2, BR2.4)", () => {
  it("gives the caller's active membership in her own organizer", async () => {
    const { portFor, personalOf } = await setup();
    const result = await portFor(ANA).requireActiveMembership(personalOf(ANA));
    expect(result).toMatchObject({ ok: true, value: { role: "owner", organizerKind: "personal" } });
  });

  it("answers NOT_FOUND to a non-member, even though the organizer exists", async () => {
    const { portFor, personalOf } = await setup();
    expect(await portFor(BETO).requireActiveMembership(personalOf(ANA))).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", reason: "organizer.not_found" },
    });
    expect(await portFor(BETO).setLastUsedOrganizer(personalOf(ANA))).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("answers NOT_FOUND to an identifier that is not a UUID", async () => {
    const { portFor } = await setup();
    expect(await portFor(ANA).requireActiveMembership("../etc")).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(await portFor(ANA).setLastUsedOrganizer("x")).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("lists only the caller's organizers", async () => {
    const { portFor, personalOf } = await setup();
    expect(await portFor(ANA).listMyOrganizers()).toEqual({
      ok: true,
      value: [
        { organizerId: personalOf(ANA), name: "Pessoal", kind: "personal", activeMemberCount: 1 },
      ],
    });
  });

  it("keeps the last used organizer, starting with the personal one", async () => {
    const { portFor, personalOf } = await setup();
    const port = portFor(ANA);
    expect(await port.getLastUsedOrganizer()).toEqual({ ok: true, value: personalOf(ANA) });
    expect(await port.setLastUsedOrganizer(personalOf(ANA))).toEqual({
      ok: true,
      value: undefined,
    });
    expect(await port.getLastUsedOrganizer()).toEqual({ ok: true, value: personalOf(ANA) });
  });

  it("lists the active members and the author labels of the organizer only (U3, BR11.6)", async () => {
    const { store, portFor, personalOf } = await setup();
    const organizer = personalOf(ANA);
    const owner = store.memberships.find((m) => m.organizerId === organizer)!;
    const ended = {
      id: "2d3e4f50-6172-4c8d-9e0f-1a2b3c4d5e6f",
      organizerId: organizer,
      personId: null,
      displayName: null,
      role: "member" as const,
      status: "ended" as const,
      joinedAt: new Date(0),
      lastUsedAt: null,
    };
    store.memberships.push(ended);
    const otherOrganizers = store.memberships.find((m) => m.personId === BETO)!;

    expect(await portFor(ANA).listActiveMembers(organizer)).toEqual({
      ok: true,
      value: [
        { membershipId: owner.id, displayName: "Ana", joinedAt: owner.joinedAt.toISOString() },
      ],
    });
    const labels = await portFor(ANA).getMembershipLabels(organizer, [
      owner.id,
      ended.id,
      otherOrganizers.id,
      "not-a-uuid",
    ]);
    expect(labels.ok && [...labels.value].sort((a, b) => a.label.localeCompare(b.label))).toEqual([
      { membershipId: owner.id, label: "Ana" },
      { membershipId: ended.id, label: "ex-membro" },
    ]);
  });

  it("gives a non-member NOT_FOUND for the members and the labels (BR13.1)", async () => {
    const { portFor, personalOf } = await setup();
    expect(await portFor(BETO).listActiveMembers(personalOf(ANA))).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(await portFor(BETO).getMembershipLabels(personalOf(ANA), [])).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });

  it("answers NOT_FOUND for the last used organizer of a person without memberships", async () => {
    const store = createInMemoryStore();
    const repos = inMemoryRepositories(store, ANA);
    const port = createOrganizersPort({
      personId: ANA,
      organizers: repos.organizers,
      memberships: repos.memberships,
      invitations: repos.invitations,
    });
    expect(await port.getLastUsedOrganizer()).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });
});

describe("listPendingInvitations (intent 261220; FR5.3, FR6.1)", () => {
  const NOW = new Date("2026-12-20T15:00:00.000Z");
  const DAY = 86_400_000;

  async function withInvitations() {
    const { store } = await setup();
    const ana = inMemoryRepositories(store, ANA);
    const casa = await ana.organizers.createShared("Casa");
    const mine = store.memberships.find((m) => m.organizerId === casa && m.personId === ANA)!.id;
    const invite = (email: string, sentAt: Date) =>
      ana.invitations.insert({
        invitationId: randomUUID(),
        organizerId: casa,
        invitedEmail: email,
        invitedByMembershipId: mine,
        tokenHash: email,
        sentAt,
        expiresAt: new Date(sentAt.getTime() + 7 * DAY),
      });
    await invite("vencido@exemplo.com", new Date(NOW.getTime() - 7 * DAY));
    await invite("caio@exemplo.com", new Date(NOW.getTime() - DAY));
    const portFor = (personId: string) => {
      const repos = inMemoryRepositories(store, personId);
      return createOrganizersPort({
        personId,
        organizers: repos.organizers,
        memberships: repos.memberships,
        invitations: repos.invitations,
        now: () => NOW,
      });
    };
    return { store, casa, portFor };
  }

  it("lists the valid ones, leaves the expired out and deletes nothing", async () => {
    const { store, casa, portFor } = await withInvitations();
    expect(await portFor(ANA).listPendingInvitations(casa)).toEqual({
      ok: true,
      value: [
        {
          invitationId: expect.any(String),
          email: "caio@exemplo.com",
          expiresAt: "2026-12-26T15:00:00.000Z",
        },
      ],
    });
    expect(store.invitations).toHaveLength(2);
  });

  it("answers NOT_FOUND to who is not an active member", async () => {
    const { casa, portFor } = await withInvitations();
    for (const id of [casa, randomUUID(), "not-an-id"]) {
      expect(await portFor(BETO).listPendingInvitations(id)).toMatchObject({
        ok: false,
        error: { code: "NOT_FOUND" },
      });
    }
  });
});
