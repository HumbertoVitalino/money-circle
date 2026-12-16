import { describe, expect, it } from "vitest";
import { ANA, addMember, BETO, CAIO, createWorld } from "@/testing/organizers-harness";
import { createOrganizer, deleteOrganizer, switchOrganizer } from "./manage-organizers";

async function withCasa() {
  const world = await createWorld();
  const created = await createOrganizer({ name: " Casa " }, { run: world.runFor(ANA) });
  if (!created.ok) throw new Error("setup failed");
  return { world, casa: created.value.organizerId };
}

describe("createOrganizer (F1, BR9.1)", () => {
  it("creates a shared organizer with the caller as owner, its categories, and makes it current", async () => {
    const { world, casa } = await withCasa();
    expect(world.store.organizers.find((o) => o.id === casa)).toMatchObject({
      name: "Casa",
      kind: "shared",
      personalOwnerId: null,
    });
    expect(world.store.memberships.filter((m) => m.organizerId === casa)).toEqual([
      expect.objectContaining({
        personId: ANA,
        role: "owner",
        status: "active",
        displayName: "Ana",
      }),
    ]);
    expect(world.events.at(-1)).toMatchObject({
      type: "OrganizerCreated",
      organizerId: casa,
      kind: "shared",
    });
    expect(world.store.categories.some((c) => c.organizerId === casa)).toBe(true);
    const current = await world.runFor(ANA)((scope) => scope.port.getLastUsedOrganizer());
    expect(current).toEqual({ ok: true, value: casa });
  });

  it("refuses an empty or too long name before any write", async () => {
    const world = await createWorld();
    const organizers = world.store.organizers.length;
    for (const [name, reason] of [
      ["  ", "organizer.nameRequired"],
      ["x".repeat(61), "organizer.nameTooLong"],
    ] as const) {
      expect(await createOrganizer({ name }, { run: world.runFor(ANA) })).toMatchObject({
        ok: false,
        error: { code: "VALIDATION", reason },
      });
    }
    expect(world.store.organizers).toHaveLength(organizers);
    expect(world.events).toEqual([]);
  });

  it("propagates a failure of the reaction, so nothing is answered as created (NFR9.11)", async () => {
    const world = await createWorld();
    const failing = await createOrganizer(
      { name: "Casa" },
      {
        run: (work) =>
          world.runFor(ANA)((scope) =>
            work({
              ...scope,
              publish: async () => {
                throw new Error("categories failed");
              },
            }),
          ),
      },
    ).catch((error: Error) => error.message);
    expect(failing).toBe("categories failed");
  });
});

describe("switchOrganizer (F2, BR9.3)", () => {
  it("makes the chosen organizer the current one", async () => {
    const { world, casa } = await withCasa();
    expect(
      await switchOrganizer({ organizerId: world.personalOf(ANA) }, { run: world.runFor(ANA) }),
    ).toEqual({
      ok: true,
      value: undefined,
    });
    expect(await world.runFor(ANA)((s) => s.port.getLastUsedOrganizer())).toEqual({
      ok: true,
      value: world.personalOf(ANA),
    });
    expect(await switchOrganizer({ organizerId: casa }, { run: world.runFor(ANA) })).toMatchObject({
      ok: true,
    });
  });

  it("answers NOT_FOUND to a non-member, with no effect (BR13.1)", async () => {
    const { world, casa } = await withCasa();
    expect(await switchOrganizer({ organizerId: casa }, { run: world.runFor(BETO) })).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", reason: "organizer.not_found" },
    });
  });
});

describe("deleteOrganizer (F8, BR12.1)", () => {
  it("publishes OrganizerDeleted while the owner is active, then deletes it all", async () => {
    const { world, casa } = await withCasa();
    addMember(world, casa, BETO);
    const result = await deleteOrganizer({ organizerId: casa }, { run: world.runFor(ANA) });
    expect(result).toEqual({ ok: true, value: { organizerId: casa } });
    expect(world.events.at(-1)).toMatchObject({
      type: "OrganizerDeleted",
      organizerId: casa,
      reason: "deleted-by-owner",
    });
    // The categories cleanup (U2) needs an active owner: it ran before the memberships went.
    expect(world.store.categories.some((c) => c.organizerId === casa)).toBe(false);
    expect(world.store.organizers.some((o) => o.id === casa)).toBe(false);
    expect(world.store.memberships.some((m) => m.organizerId === casa)).toBe(false);
    expect(await world.runFor(ANA)((s) => s.port.getLastUsedOrganizer())).toEqual({
      ok: true,
      value: world.personalOf(ANA),
    });
  });

  it("refuses a member with FORBIDDEN and a non-member with NOT_FOUND, with no effect (BR11.1, BR13.1)", async () => {
    const { world, casa } = await withCasa();
    addMember(world, casa, BETO);
    const events = world.events.length;
    expect(await deleteOrganizer({ organizerId: casa }, { run: world.runFor(BETO) })).toEqual({
      ok: false,
      error: { code: "FORBIDDEN", reason: "membership.ownerOnly" },
    });
    expect(await deleteOrganizer({ organizerId: casa }, { run: world.runFor(CAIO) })).toMatchObject(
      {
        ok: false,
        error: { code: "NOT_FOUND" },
      },
    );
    expect(world.events).toHaveLength(events);
    expect(world.store.organizers.some((o) => o.id === casa)).toBe(true);
  });

  it("never deletes the personal organizer, and repeating a deletion is NOT_FOUND (BR9.4, NFR9.12)", async () => {
    const { world, casa } = await withCasa();
    expect(
      await deleteOrganizer({ organizerId: world.personalOf(ANA) }, { run: world.runFor(ANA) }),
    ).toEqual({ ok: false, error: { code: "FORBIDDEN", reason: "organizer.personal" } });
    await deleteOrganizer({ organizerId: casa }, { run: world.runFor(ANA) });
    expect(await deleteOrganizer({ organizerId: casa }, { run: world.runFor(ANA) })).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });
});
