import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { recordTransaction } from "@/ledger/application/record-transaction";
import { createEvent } from "@/platform/events/events.v1";
import { inMemoryRepositories } from "@/testing/in-memory";
import { addCard, ANA, CAIO, createLedgerWorld } from "@/testing/ledger-harness";
import { onAccountDeleted } from "./on-account-deleted";

async function world() {
  const w = await createLedgerWorld("2026-03-20T15:00:00.000Z");
  const anaCard = await addCard(w, ANA, { closingDay: 5 });
  const caioCard = await addCard(w, CAIO, { closingDay: 9 });
  await recordTransaction(
    {
      organizerId: w.casa,
      amountCents: 30_000,
      categoryId: w.category(w.casa, "Moradia"),
      idempotencyKey: randomUUID(),
      installments: { cardId: anaCard, count: 3 },
    },
    w.depsFor(ANA).deps,
  );
  return { w, anaCard, caioCard };
}

describe("reaction to AccountDeleted, cards (BR18.2, NFR3.22, NFR9.21)", () => {
  it("deletes only her cards and leaves the purchases without a card, installments as they are", async () => {
    const { w, caioCard } = await world();
    const before = w.store.transactions.map((t) => [t.amountCents, t.occurredOn]);
    const repos = inMemoryRepositories(w.store, ANA);
    await repos.organizers.markAccountDeletion();
    await onAccountDeleted(createEvent("AccountDeleted", { personId: ANA }), {
      cards: repos.cards,
    });
    await onAccountDeleted(createEvent("AccountDeleted", { personId: ANA }), {
      cards: repos.cards,
    });

    expect(w.store.cards.map((c) => c.cardId)).toEqual([caioCard]);
    expect(w.store.purchases[0]).toMatchObject({ cardId: null, closingDayUsed: 5 });
    expect(w.store.transactions.map((t) => [t.amountCents, t.occurredOn])).toEqual(before);
  });

  it("refuses without the account deletion mark, and for another person's account", async () => {
    const { w } = await world();
    const repos = inMemoryRepositories(w.store, ANA);
    await expect(
      onAccountDeleted(createEvent("AccountDeleted", { personId: ANA }), { cards: repos.cards }),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      onAccountDeleted(createEvent("AccountDeleted", { personId: CAIO }), { cards: repos.cards }),
    ).rejects.toThrow("same person");
    expect(w.store.cards).toHaveLength(2);
  });
});
