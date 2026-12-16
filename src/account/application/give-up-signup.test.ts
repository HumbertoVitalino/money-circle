import { describe, expect, it } from "vitest";
import { activateInMemory } from "@/testing/activation-harness";
import { createInMemoryStore, inMemoryRepositories } from "@/testing/in-memory";
import { GIVE_UP_REASONS, giveUpSignup } from "./give-up-signup";

const PERSON = "9c1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";

function deps(store = createInMemoryStore()) {
  const repos = inMemoryRepositories(store, PERSON);
  return { store, deps: { personId: PERSON, profiles: repos.profiles, deletion: repos.deletion } };
}

describe("giveUpSignup, 'Não quero criar a conta' (BR21.24)", () => {
  it("removes a person without profile from the provider", async () => {
    const { store, deps: d } = deps();
    expect(await giveUpSignup(d)).toEqual({ ok: true, value: { removed: true } });
    expect(store.removedPeople).toEqual([PERSON]);
  });

  it("refuses an activated person, who deletes the account instead (F8)", async () => {
    const store = createInMemoryStore();
    await activateInMemory(store, {
      personId: PERSON,
      verifiedEmail: "d@exemplo.com",
      displayName: "D",
    });
    const { deps: d } = deps(store);
    expect(await giveUpSignup(d)).toMatchObject({
      ok: false,
      error: { code: "FORBIDDEN", reason: GIVE_UP_REASONS.activated },
    });
    expect(store.removedPeople).toEqual([]);
    expect(store.profiles).toHaveLength(1);
  });

  it("answers removed: false when another request already removed her", async () => {
    const { store, deps: d } = deps();
    await giveUpSignup(d);
    expect(await giveUpSignup(d)).toEqual({ ok: true, value: { removed: false } });
    expect(store.removedPeople).toEqual([PERSON]);
  });

  it("propagates a database failure", async () => {
    const { deps: d } = deps();
    await expect(
      giveUpSignup({
        ...d,
        deletion: {
          ...d.deletion,
          deleteMineUnactivated: async () => {
            throw new Error("database down");
          },
        },
      }),
    ).rejects.toThrow("database down");
  });

  it("writes no profile, acceptance or organizer", async () => {
    const { store, deps: d } = deps();
    await giveUpSignup(d);
    expect(store.profiles).toEqual([]);
    expect(store.acceptances).toEqual([]);
    expect(store.organizers).toEqual([]);
  });
});
