import { describe, expect, it, vi } from "vitest";
import { activateInMemory, TEST_ACCEPTANCE } from "@/testing/activation-harness";
import { createInMemoryStore, inMemoryRepositories } from "@/testing/in-memory";
import { createAccountPort } from "./account-port";
import { activatePerson } from "./activate-person";

const PERSON = "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const identity = { personId: PERSON, verifiedEmail: "Ana@Exemplo.com", displayName: " Ana " };

describe("activatePerson (BR1.8)", () => {
  it("writes the profile and publishes AccountActivated on the first sign-in", async () => {
    const store = createInMemoryStore();
    const repos = inMemoryRepositories(store, PERSON);
    const publish = vi.fn(async () => {});
    const at = new Date("2026-11-28T15:00:00.000Z");

    const result = await activatePerson(identity, TEST_ACCEPTANCE, {
      profiles: repos.profiles,
      acceptances: repos.acceptances,
      publish,
      now: () => at,
    });

    expect(result).toEqual({
      ok: true,
      value: {
        activated: true,
        person: { personId: PERSON, displayName: "Ana", verifiedEmail: "ana@exemplo.com" },
      },
    });
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "AccountActivated",
        personId: PERSON,
        occurredAt: at.toISOString(),
      }),
    );
    expect(store.profiles[0]?.activatedAt).toEqual(at);
  });

  it("publishes nothing on the next sign-ins", async () => {
    const store = createInMemoryStore();
    const repos = inMemoryRepositories(store, PERSON);
    const publish = vi.fn(async () => {});
    const deps = { profiles: repos.profiles, acceptances: repos.acceptances, publish };
    await activatePerson(identity, TEST_ACCEPTANCE, deps);
    const second = await activatePerson(
      { ...identity, displayName: "Outro" },
      { ...TEST_ACCEPTANCE, channel: "before-you-start" },
      deps,
    );

    expect(publish).toHaveBeenCalledTimes(1);
    expect(second.ok && second.value.activated).toBe(false);
    expect(second.ok && second.value.person.displayName).toBe("Ana");
    // U7: the acceptance is written only with the profile, once.
    expect(store.acceptances).toHaveLength(1);
    expect(store.acceptances[0]?.channel).toBe("signup-form");
  });

  it("writes the acceptance with the profile, with the form's moment and channel (BR21.3)", async () => {
    const store = createInMemoryStore();
    await activateInMemory(store, identity);
    expect(store.acceptances).toEqual([
      {
        acceptanceId: expect.any(String),
        personId: PERSON,
        policyVersion: "2026-12-v1",
        termsVersion: "2026-12-v1",
        acceptedAt: TEST_ACCEPTANCE.acceptedAt,
        channel: "signup-form",
      },
    ]);
  });

  it("writes nothing when writing the acceptance fails (all or nothing, BR21.3)", async () => {
    const store = createInMemoryStore();
    const repos = inMemoryRepositories(store, PERSON);
    const publish = vi.fn(async () => {});
    await expect(
      activatePerson(identity, TEST_ACCEPTANCE, {
        profiles: repos.profiles,
        acceptances: {
          ...repos.acceptances,
          insert: async () => {
            throw new Error("acceptance failed");
          },
        },
        publish,
      }),
    ).rejects.toThrow("acceptance failed");
    expect(publish).not.toHaveBeenCalled();
  });

  it("propagates a subscriber failure so the transaction rolls back (NFR9.3)", async () => {
    const store = createInMemoryStore();
    await expect(activateInMemory(store, identity, { failCategories: true })).rejects.toThrow(
      "categories failed",
    );
  });

  it("creates the personal space and the 10 default expense categories once through the event chain", async () => {
    const store = createInMemoryStore();
    await activateInMemory(store, identity);
    await activateInMemory(store, identity);
    expect(store.organizers).toHaveLength(1);
    expect(store.organizers[0]).toMatchObject({
      name: "Pessoal",
      kind: "personal",
      personalOwnerId: PERSON,
    });
    expect(store.memberships).toHaveLength(1);
    expect(store.categories).toHaveLength(10);
  });
});

describe("AccountPort.getCurrentPerson", () => {
  it("returns the caller's own profile", async () => {
    const store = createInMemoryStore();
    await activateInMemory(store, identity);
    const port = createAccountPort({
      personId: PERSON,
      profiles: inMemoryRepositories(store, PERSON).profiles,
    });
    expect(await port.getCurrentPerson()).toEqual({
      ok: true,
      value: { personId: PERSON, displayName: "Ana", verifiedEmail: "ana@exemplo.com" },
    });
  });

  it("answers NOT_FOUND before the activation", async () => {
    const store = createInMemoryStore();
    const port = createAccountPort({
      personId: PERSON,
      profiles: inMemoryRepositories(store, PERSON).profiles,
    });
    expect(await port.getCurrentPerson()).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });
});
