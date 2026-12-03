import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { onOrganizerDeleted as deleteCategories } from "@/categories/application/on-organizer-deleted";
import { createEventBus, subscribe } from "@/platform/events/bus";
import { createEvent } from "@/platform/events/events.v1";
import { inMemoryRepositories } from "@/testing/in-memory";
import { addCard, ANA, CAIO, createLedgerWorld } from "@/testing/ledger-harness";
import { onOrganizerDeleted } from "./on-organizer-deleted";
import { recordTransaction } from "./record-transaction";

async function filledCasa() {
  const w = await createLedgerWorld("2026-03-20T15:00:00.000Z");
  const deps = w.depsFor(ANA).deps;
  const cardId = await addCard(w, ANA);
  for (const extra of [{}, { recurring: true }, { installments: { cardId, count: 4 } }]) {
    await recordTransaction(
      {
        organizerId: w.casa,
        amountCents: 10_000,
        categoryId: w.category(w.casa, "Moradia"),
        idempotencyKey: randomUUID(),
        ...extra,
      },
      deps,
    );
  }
  await recordTransaction(
    {
      organizerId: w.pessoal,
      amountCents: 500,
      categoryId: w.category(w.pessoal, "Alimentação"),
      idempotencyKey: randomUUID(),
    },
    deps,
  );
  const publishAs = (personId: string) => {
    const repos = inMemoryRepositories(w.store, personId);
    const bus = createEventBus<null>([
      subscribe<null, "OrganizerDeleted">("OrganizerDeleted", "Categories (U2)", (event) =>
        deleteCategories(event, { categories: repos.categories }),
      ),
      subscribe<null, "OrganizerDeleted">("OrganizerDeleted", "Ledger (U4)", (event) =>
        onOrganizerDeleted(event, { cleanup: repos.cleanup }),
      ),
    ]);
    return bus.publish(
      null,
      createEvent("OrganizerDeleted", { organizerId: w.casa, reason: "deleted-by-owner" }),
    );
  };
  return { w, publishAs };
}

describe("reaction to OrganizerDeleted, Ledger (U4) (BR18.1, NFR9.21)", () => {
  it("deletes the transactions, series and purchases of that organizer only, after Categories", async () => {
    const { w, publishAs } = await filledCasa();
    await publishAs(ANA);
    await publishAs(ANA);
    expect(w.store.transactions.map((t) => t.organizerId)).toEqual([w.pessoal]);
    expect(w.store.series).toEqual([]);
    expect(w.store.purchases).toEqual([]);
    expect(w.store.cards).toHaveLength(1);
  });

  it("lets the refusal for a member who is not the owner reach the publisher", async () => {
    const { w, publishAs } = await filledCasa();
    const before = w.store.transactions.length;
    await expect(publishAs(CAIO)).rejects.toMatchObject({ code: "42501" });
    expect(w.store.transactions).toHaveLength(before);
  });
});
