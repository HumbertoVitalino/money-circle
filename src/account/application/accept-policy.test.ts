import { describe, expect, it, vi } from "vitest";
import { ACCEPTANCE_REASONS } from "@/account/domain/policy-acceptance";
import { activateInMemory } from "@/testing/activation-harness";
import { createInMemoryStore, inMemoryRepositories } from "@/testing/in-memory";
import { acceptPolicy } from "./accept-policy";

const PERSON = "7a1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const identity = { personId: PERSON, verifiedEmail: "bia@exemplo.com", displayName: "Bia" };
const CURRENT = { policyVersion: "2026-12-v1", termsVersion: "2026-12-v1" };
const NEXT = { policyVersion: "2027-03-v2", termsVersion: "2026-12-v1" };
const NOW = new Date("2026-12-04T12:00:00.000Z");

function setup() {
  const store = createInMemoryStore();
  const repos = inMemoryRepositories(store, PERSON);
  const publish = vi.fn(async () => {});
  const deps = (current = CURRENT) => ({
    profiles: repos.profiles,
    acceptances: repos.acceptances,
    publish,
    current,
    now: () => NOW,
  });
  return { store, publish, deps };
}

describe("acceptPolicy, 'Continuar' in 'Antes de começar' (BR21.4, BR21.5)", () => {
  it("activates on the first access with channel before-you-start (BR21.5)", async () => {
    const { store, publish, deps } = setup();
    const result = await acceptPolicy({ ...CURRENT, accepted: true }, identity, deps());
    expect(result).toEqual({ ok: true, value: { activated: true } });
    expect(store.profiles).toHaveLength(1);
    expect(store.acceptances).toMatchObject([
      { ...CURRENT, acceptedAt: NOW, channel: "before-you-start" },
    ]);
    expect(publish).toHaveBeenCalledWith(expect.objectContaining({ type: "AccountActivated" }));
  });

  it("writes a new acceptance for a new version, without a second activation (BR21.4)", async () => {
    const { store, publish, deps } = setup();
    await activateInMemory(store, identity);
    const result = await acceptPolicy({ ...NEXT, accepted: true }, identity, deps(NEXT));
    expect(result).toEqual({ ok: true, value: { activated: false } });
    expect(store.acceptances.map((a) => [a.policyVersion, a.channel])).toEqual([
      ["2026-12-v1", "signup-form"],
      ["2027-03-v2", "before-you-start"],
    ]);
    expect(publish).not.toHaveBeenCalled();
  });

  it("refuses without writing when the versions changed with the screen open (NFR9.33)", async () => {
    const { store, deps } = setup();
    const result = await acceptPolicy({ ...CURRENT, accepted: true }, identity, deps(NEXT));
    expect(result).toMatchObject({
      ok: false,
      error: { code: "CONFLICT", reason: ACCEPTANCE_REASONS.versionChanged },
    });
    expect(store.profiles).toHaveLength(0);
    expect(store.acceptances).toHaveLength(0);
  });

  it("refuses without the ticked box, creating nothing", async () => {
    const { store, deps } = setup();
    const result = await acceptPolicy({ ...CURRENT, accepted: false }, identity, deps());
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
    expect(store.profiles).toHaveLength(0);
  });

  it("refuses versions that are not strings, as forged input", async () => {
    const { store, deps } = setup();
    const result = await acceptPolicy(
      { policyVersion: ["2026-12-v1"], termsVersion: "2026-12-v1", accepted: true },
      identity,
      deps(),
    );
    expect(result.ok).toBe(false);
    expect(store.acceptances).toHaveLength(0);
  });

  it("accepting the current versions again writes nothing new", async () => {
    const { store, deps } = setup();
    await acceptPolicy({ ...CURRENT, accepted: true }, identity, deps());
    const again = await acceptPolicy({ ...CURRENT, accepted: true }, identity, deps());
    expect(again).toEqual({ ok: true, value: { activated: false } });
    expect(store.acceptances).toHaveLength(1);
  });
});
