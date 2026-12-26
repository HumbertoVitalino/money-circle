import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { addCard, ANA, BETO, CAIO, createLedgerWorld } from "@/testing/ledger-harness";
import { recordTransaction } from "./record-transaction";
import { undoTransaction } from "./undo-transaction";

async function recorded(extra: { recurring?: boolean; card?: boolean } = {}) {
  const world = await createLedgerWorld("2026-11-20T15:00:00.000Z");
  const deps = world.depsFor(ANA).deps;
  const cardId = extra.card ? await addCard(world, ANA) : undefined;
  const result = await recordTransaction(
    {
      organizerId: world.casa,
      amountCents: 30_000,
      categoryId: world.category(world.casa, "Moradia"),
      idempotencyKey: randomUUID(),
      recurring: extra.recurring,
      installments: cardId ? { cardId, count: 3 } : undefined,
    },
    deps,
  );
  if (!result.ok) throw new Error("setup failed");
  const undo = (personId = ANA) =>
    undoTransaction(
      { organizerId: world.casa, transactionId: result.value.transactionId },
      world.depsFor(personId).deps,
    );
  return { world, undo };
}

describe("undoTransaction (F2, BR14.4, NFR9.19)", () => {
  it("deletes the single transaction within the 10 s and answers success twice", async () => {
    const { world, undo } = await recorded();
    world.setNow("2026-11-20T15:00:09.000Z");
    expect(await undo()).toEqual({ ok: true, value: { undone: true } });
    expect(world.store.transactions.filter((t) => t.organizerId === world.casa)).toEqual([]);
    expect(await undo()).toEqual({ ok: true, value: { undone: false } });
  });

  it("refuses after the window, with the message to edit instead", async () => {
    const { world, undo } = await recorded();
    world.setNow("2026-11-20T15:00:11.000Z");
    expect(await undo()).toMatchObject({ ok: false, error: { reason: "undo.expired" } });
    expect(world.store.transactions.filter((t) => t.organizerId === world.casa)).toHaveLength(1);
  });

  it("lets only the author undo, and answers NOT_FOUND to a non-member", async () => {
    const { world, undo } = await recorded();
    expect(await undo(CAIO)).toMatchObject({ error: { code: "FORBIDDEN" } });
    expect(await undo(BETO)).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(world.store.transactions.filter((t) => t.organizerId === world.casa)).toHaveLength(1);
  });

  it("deletes the whole series with its occurrences", async () => {
    const { world, undo } = await recorded({ recurring: true });
    expect(await undo()).toEqual({ ok: true, value: { undone: true } });
    expect(world.store.series).toEqual([]);
    expect(world.store.transactions.filter((t) => t.recurringSeriesId)).toEqual([]);
  });

  it("deletes the purchase with every installment", async () => {
    const { world, undo } = await recorded({ card: true });
    expect(world.store.transactions.filter((t) => t.installmentPurchaseId)).toHaveLength(3);
    expect(await undo()).toEqual({ ok: true, value: { undone: true } });
    expect(world.store.purchases).toEqual([]);
    expect(world.store.transactions.filter((t) => t.installmentPurchaseId)).toEqual([]);
  });
});
