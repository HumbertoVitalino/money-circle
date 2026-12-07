import { describe, expect, it } from "vitest";
import { createEventBus, subscribe } from "@/platform/events/bus";
import { createEvent } from "@/platform/events/events.v1";
import { activateInMemory } from "@/testing/activation-harness";
import { createInMemoryStore, inMemoryRepositories } from "@/testing/in-memory";
import { onOrganizerDeleted } from "./on-organizer-deleted";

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
  const organizerId = store.organizers.find((o) => o.personalOwnerId === ANA)!.id;
  const publishAs = (personId: string) => {
    const bus = createEventBus<null>([
      subscribe<null, "OrganizerDeleted">("OrganizerDeleted", "Categories (U2)", (event) =>
        onOrganizerDeleted(event, {
          categories: inMemoryRepositories(store, personId).categories,
        }),
      ),
    ]);
    return bus.publish(
      null,
      createEvent("OrganizerDeleted", { organizerId, reason: "deleted-by-owner" }),
    );
  };
  const count = (id: string) => store.categories.filter((c) => c.organizerId === id).length;
  return { store, organizerId, publishAs, count };
}

describe("reaction to OrganizerDeleted (BR8.3, NFR9.10)", () => {
  it("deletes the categories of that organizer only, and repeating it is harmless", async () => {
    const { publishAs, count, organizerId, store } = await setup();
    await publishAs(ANA);
    await publishAs(ANA);
    expect(count(organizerId)).toBe(0);
    // Intent 261206 (BR4.1): 10 expense categories per organizer, no income ones.
    expect(store.categories).toHaveLength(10);
  });

  it("lets a refusal of the database reach the publisher", async () => {
    const { publishAs, count, organizerId } = await setup();
    await expect(publishAs(BETO)).rejects.toMatchObject({ code: "42501" });
    expect(count(organizerId)).toBe(10);
  });
});
