import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { inMemoryRepositories } from "@/testing/in-memory";
import { addCard, ANA, BETO, CAIO, createLedgerWorld } from "@/testing/ledger-harness";
import { deleteTransaction } from "./delete-transaction";
import { recordTransaction } from "./record-transaction";

async function world() {
  const w = await createLedgerWorld("2026-03-20T15:00:00.000Z");
  const record = async (extra: Record<string, unknown> = {}) => {
    const result = await recordTransaction(
      {
        organizerId: w.casa,
        amountCents: 200_000,
        categoryId: w.category(w.casa, "Moradia"),
        idempotencyKey: randomUUID(),
        ...extra,
      },
      w.depsFor(ANA).deps,
    );
    if (!result.ok) throw new Error("setup failed");
    return result.value;
  };
  const remove = (transactionId: string, scope?: "only" | "forward", personId = CAIO) =>
    deleteTransaction({ organizerId: w.casa, transactionId, scope }, w.depsFor(personId).deps);
  return { w, record, remove };
}

async function withSeries() {
  const base = await world();
  await base.record({ recurring: true, occurredOn: "2026-01-10" });
  await inMemoryRepositories(base.w.store, ANA).series.ensureMonth(base.w.casa, "2026-05");
  const month = (m: string) => base.w.store.transactions.find((t) => t.occurrenceMonth === m)!;
  const months = () =>
    base.w.store.transactions
      .filter((t) => t.recurringSeriesId)
      .map((t) => t.occurrenceMonth)
      .sort();
  return { ...base, month, months };
}

describe("deleteTransaction (T6, BR14.6, BR15.7, BR17.7)", () => {
  it("lets any active member delete a single transaction", async () => {
    const { w, record, remove } = await world();
    const tx = await record();
    expect(await remove(tx.transactionId)).toEqual({
      ok: true,
      value: { deleted: "transaction", count: 1 },
    });
    expect(w.store.transactions.filter((t) => t.organizerId === w.casa)).toEqual([]);
  });

  it("só este mês deletes only that occurrence, and it never comes back", async () => {
    const { w, month, months, remove } = await withSeries();
    expect(await remove(month("2026-03").transactionId, "only")).toMatchObject({
      value: { deleted: "occurrence" },
    });
    await inMemoryRepositories(w.store, ANA).series.ensureMonth(w.casa, "2026-05");
    expect(months()).toEqual(["2026-01", "2026-02", "2026-04", "2026-05"]);
  });

  it("este e os próximos ends the series from that month (BR15.5)", async () => {
    const { w, month, months, remove } = await withSeries();
    expect(await remove(month("2026-04").transactionId, "forward")).toMatchObject({
      value: { deleted: "series", count: 2 },
    });
    expect(months()).toEqual(["2026-01", "2026-02", "2026-03"]);
    expect(w.store.series[0]?.endMonth).toBe("2026-04");
    await inMemoryRepositories(w.store, ANA).series.ensureMonth(w.casa, "2026-08");
    expect(months()).toEqual(["2026-01", "2026-02", "2026-03"]);
  });

  it("from the first month, deletes the series and every occurrence", async () => {
    const { w, month, months, remove } = await withSeries();
    await remove(month("2026-01").transactionId, "forward");
    expect(months()).toEqual([]);
    expect(w.store.series).toEqual([]);
  });

  it("deletes the whole purchase from any installment", async () => {
    const { w, record, remove } = await world();
    const cardId = await addCard(w, ANA);
    await record({ installments: { cardId, count: 10 }, amountCents: 150_000 });
    const third = w.store.transactions.find((t) => t.installmentNumber === 3)!;
    expect(await remove(third.transactionId)).toEqual({
      ok: true,
      value: { deleted: "purchase", count: 10 },
    });
    expect(w.store.purchases).toEqual([]);
    expect(w.store.transactions.filter((t) => t.installmentPurchaseId)).toEqual([]);
  });

  it("answers NOT_FOUND to a non-member and for a transaction that does not exist", async () => {
    const { w, record, remove } = await world();
    const tx = await record();
    expect(await remove(tx.transactionId, undefined, BETO)).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(await remove(randomUUID())).toMatchObject({
      error: { reason: "transaction.not_found" },
    });
    expect(w.store.transactions.filter((t) => t.organizerId === w.casa)).toHaveLength(1);
  });
});
