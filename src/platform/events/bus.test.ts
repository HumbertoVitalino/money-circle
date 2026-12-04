import { describe, expect, it } from "vitest";
import { createEventBus, EventChainTooDeepError, MAX_EVENT_CHAIN_DEPTH, subscribe } from "./bus";
import { createEvent, EVENT_ADDRESSES } from "./events.v1";

interface FakeTx {
  writes: string[];
}

const PERSON = "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const ORGANIZER = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";

describe("event bus", () => {
  it("runs the subscribers of a channel in their registered order, with the same tx", async () => {
    const seen: string[] = [];
    const bus = createEventBus<FakeTx>([
      subscribe("AccountActivated", "First", async (_e, { tx }) => {
        seen.push(`first:${tx.writes.length}`);
      }),
      subscribe("OrganizerCreated", "Other", async () => {
        seen.push("other");
      }),
      subscribe("AccountActivated", "Second", async (_e, { tx }) => {
        seen.push(`second:${tx.writes.length}`);
      }),
    ]);
    const tx: FakeTx = { writes: ["profile"] };

    await bus.publish(tx, createEvent("AccountActivated", { personId: PERSON }));

    expect(seen).toEqual(["first:1", "second:1"]);
    expect(bus.subscribersOf("AccountActivated")).toEqual(["First", "Second"]);
    expect(bus.subscribersOf("AccountDeleted")).toEqual([]);
  });

  it("propagates a subscriber failure to the publisher and stops the next subscribers", async () => {
    const seen: string[] = [];
    const failure = new Error("categories failed");
    const bus = createEventBus<FakeTx>([
      subscribe("OrganizerCreated", "A", async () => {
        throw failure;
      }),
      subscribe("OrganizerCreated", "B", async () => {
        seen.push("B");
      }),
    ]);

    await expect(
      bus.publish(
        { writes: [] },
        createEvent("OrganizerCreated", { organizerId: ORGANIZER, kind: "personal" }),
      ),
    ).rejects.toBe(failure);
    expect(seen).toEqual([]);
  });

  it("fails the publication of OrganizerDeleted when a later subscriber fails (BR8.3)", async () => {
    const failure = new Error("ledger failed");
    const bus = createEventBus<FakeTx>([
      subscribe("OrganizerDeleted", "Categories (U2)", async (event, { tx }) => {
        tx.writes.push(`categories:${event.organizerId}`);
      }),
      subscribe("OrganizerDeleted", "Ledger (U4)", async () => {
        throw failure;
      }),
    ]);
    const tx: FakeTx = { writes: [] };
    await expect(
      bus.publish(
        tx,
        createEvent("OrganizerDeleted", { organizerId: ORGANIZER, reason: "account-deleted" }),
      ),
    ).rejects.toBe(failure);
    // The write already made belongs to the same transaction, which the publisher rolls back.
    expect(tx.writes).toEqual([`categories:${ORGANIZER}`]);
  });

  it("does nothing for an event without subscribers", async () => {
    const bus = createEventBus<FakeTx>([]);
    const tx: FakeTx = { writes: [] };
    await bus.publish(tx, createEvent("AccountDeleted", { personId: PERSON }));
    expect(tx.writes).toEqual([]);
  });

  it("delivers chained events in the same transaction before the next subscriber", async () => {
    const order: string[] = [];
    const bus = createEventBus<FakeTx>([
      subscribe("AccountActivated", "Organizers (U1)", async (event, { tx, publish }) => {
        tx.writes.push("organizer");
        order.push(`organizers:${event.personId}`);
        await publish(
          createEvent("OrganizerCreated", { organizerId: ORGANIZER, kind: "personal" }),
        );
      }),
      subscribe("AccountActivated", "Later", async () => {
        order.push("later");
      }),
      subscribe("OrganizerCreated", "Categories (U1)", async (event, { tx }) => {
        tx.writes.push("categories");
        order.push(`categories:${event.organizerId}`);
      }),
    ]);
    const tx: FakeTx = { writes: [] };

    await bus.publish(tx, createEvent("AccountActivated", { personId: PERSON }));

    expect(order).toEqual([`organizers:${PERSON}`, `categories:${ORGANIZER}`, "later"]);
    expect(tx.writes).toEqual(["organizer", "categories"]);
  });

  it("propagates a failure of a chained subscriber to the first publisher", async () => {
    const failure = new Error("chained failed");
    const bus = createEventBus<FakeTx>([
      subscribe("AccountActivated", "Organizers (U1)", async (_event, { publish }) => {
        await publish(
          createEvent("OrganizerCreated", { organizerId: ORGANIZER, kind: "personal" }),
        );
      }),
      subscribe("OrganizerCreated", "Categories (U1)", async () => {
        throw failure;
      }),
    ]);
    await expect(
      bus.publish({ writes: [] }, createEvent("AccountActivated", { personId: PERSON })),
    ).rejects.toBe(failure);
  });

  it("runs the OrganizerDeleted cleanup inside the AccountDeleted reaction, before it goes on (U3)", async () => {
    const bus = createEventBus<FakeTx>([
      subscribe("AccountDeleted", "Organizers (U3)", async (_event, { tx, publish }) => {
        tx.writes.push("owner still active");
        await publish(
          createEvent("OrganizerDeleted", { organizerId: ORGANIZER, reason: "account-deleted" }),
        );
        tx.writes.push("organizer deleted");
        await publish(
          createEvent("MembershipEnded", {
            organizerId: ORGANIZER,
            membershipId: PERSON,
            reason: "account-deleted",
          }),
        );
      }),
      subscribe("OrganizerDeleted", "Categories (U2)", async (_event, { tx }) => {
        tx.writes.push("categories");
      }),
    ]);
    const tx: FakeTx = { writes: [] };
    await bus.publish(tx, createEvent("AccountDeleted", { personId: PERSON }));
    expect(tx.writes).toEqual(["owner still active", "categories", "organizer deleted"]);
    expect(bus.subscribersOf("MembershipEnded")).toEqual([]);
  });

  it("runs the Ledger cleanups of U4 in the order of the catalog (BR18.1, BR18.2)", async () => {
    const bus = createEventBus<FakeTx>([
      subscribe("AccountDeleted", "Organizers (U3)", async (_event, { tx, publish }) => {
        tx.writes.push("mark account deletion");
        await publish(
          createEvent("OrganizerDeleted", { organizerId: ORGANIZER, reason: "account-deleted" }),
        );
        tx.writes.push("organizer deleted");
      }),
      subscribe("AccountDeleted", "Ledger (U4)", async (_event, { tx }) => {
        tx.writes.push("cards");
      }),
      subscribe("OrganizerDeleted", "Categories (U2)", async (_event, { tx }) => {
        tx.writes.push("categories");
      }),
      subscribe("OrganizerDeleted", "Ledger (U4)", async (_event, { tx }) => {
        tx.writes.push("transactions, series and purchases");
      }),
    ]);
    const tx: FakeTx = { writes: [] };
    await bus.publish(tx, createEvent("AccountDeleted", { personId: PERSON }));
    expect(tx.writes).toEqual([
      "mark account deletion",
      "categories",
      "transactions, series and purchases",
      "organizer deleted",
      "cards",
    ]);
  });

  it("runs IncomeSplit (U6) last on OrganizerDeleted and undoes an exit whose freeze fails (BR20.9, BR20.13)", async () => {
    const failure = new Error("freeze failed");
    const bus = createEventBus<FakeTx>([
      subscribe("OrganizerDeleted", "Categories (U2)", async (_event, { tx }) => {
        tx.writes.push("categories");
      }),
      subscribe("OrganizerDeleted", "Ledger (U4)", async (_event, { tx }) => {
        tx.writes.push("ledger");
      }),
      subscribe("OrganizerDeleted", "IncomeSplit (U6)", async (_event, { tx }) => {
        tx.writes.push("incomes, preferences and frozen months");
      }),
      subscribe("MembershipEnded", "IncomeSplit (U6)", async () => {
        throw failure;
      }),
    ]);
    const tx: FakeTx = { writes: [] };
    await bus.publish(
      tx,
      createEvent("OrganizerDeleted", { organizerId: ORGANIZER, reason: "deleted-by-owner" }),
    );
    expect(tx.writes).toEqual(["categories", "ledger", "incomes, preferences and frozen months"]);
    await expect(
      bus.publish(
        tx,
        createEvent("MembershipEnded", {
          organizerId: ORGANIZER,
          membershipId: PERSON,
          reason: "left",
        }),
      ),
    ).rejects.toBe(failure);
  });

  it("refuses an event cycle instead of looping forever", async () => {
    const bus = createEventBus<FakeTx>([
      subscribe("AccountActivated", "Loop", async (event, { publish }) =>
        publish(createEvent("AccountActivated", { personId: event.personId })),
      ),
    ]);
    await expect(
      bus.publish({ writes: [] }, createEvent("AccountActivated", { personId: PERSON })),
    ).rejects.toBeInstanceOf(EventChainTooDeepError);
    expect(MAX_EVENT_CHAIN_DEPTH).toBeGreaterThan(2);
  });

  it("builds events with a V1 envelope and only identifiers", () => {
    const at = new Date("2026-11-28T15:00:00.000Z");
    const event = createEvent(
      "OrganizerCreated",
      { organizerId: ORGANIZER, kind: "personal" },
      () => at,
    );
    expect(event).toEqual({
      eventId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      type: "OrganizerCreated",
      version: 1,
      occurredAt: "2026-11-28T15:00:00.000Z",
      organizerId: ORGANIZER,
      kind: "personal",
    });
    expect(EVENT_ADDRESSES.OrganizerCreated).toBe("organizers.organizer-created.v1");
  });
});
