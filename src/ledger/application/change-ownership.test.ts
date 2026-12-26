import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { addCard, ANA, BETO, CAIO, createLedgerWorld } from "@/testing/ledger-harness";
import { changeOwnership } from "./change-ownership";
import { recordTransaction } from "./record-transaction";

// Intent 261206, U3 (BR1.1 to BR1.6, BR3.1 to BR3.4, BR5.3; NFR7.14): "De quem é" changed alone,
// over the in-memory stand-ins of the trigger (src/testing/in-memory.ts).
async function world() {
  const w = await createLedgerWorld("2026-03-20T15:00:00.000Z");
  const moradia = w.category(w.casa, "Moradia");
  const caio = w.membershipOf(w.casa, CAIO);
  const record = async (extra: Record<string, unknown> = {}, organizerId = w.casa) => {
    const result = await recordTransaction(
      {
        organizerId,
        amountCents: 200_000,
        categoryId: organizerId === w.casa ? moradia : w.category(organizerId, "Mercado"),
        idempotencyKey: randomUUID(),
        ...extra,
      },
      w.depsFor(ANA).deps,
    );
    if (!result.ok) throw new Error(`setup failed: ${result.error.reason}`);
    return result.value;
  };
  return { w, caio, record };
}

const member = (id: string) => ({ ownership: "member", ownerMembershipId: id });
const AUTHOR = { ownership: "author", ownerMembershipId: null };

describe("changeOwnership (intent 261206 U3)", () => {
  it("names another member: the expense waits for her confirmation (BR3.1)", async () => {
    const { w, caio, record } = await world();
    const tx = await record();
    const result = await changeOwnership(
      { organizerId: w.casa, transactionId: tx.transactionId, ownership: member(caio) },
      w.depsFor(ANA).deps,
    );
    expect(result).toMatchObject({
      ok: true,
      value: {
        ownership: {
          kind: "member",
          ownerMembershipId: caio,
          confirmation: "pending",
          ownerEnded: false,
        },
      },
    });
  });

  it("the named person naming herself is confirmed at once (BR3.3 b)", async () => {
    const { w, caio, record } = await world();
    const tx = await record();
    const result = await changeOwnership(
      { organizerId: w.casa, transactionId: tx.transactionId, ownership: member(caio) },
      w.depsFor(CAIO).deps,
    );
    expect(result).toMatchObject({ ok: true, value: { ownership: { confirmation: "confirmed" } } });
  });

  it("refuses the author named as 'Só de', an unknown kind and a missing choice (VALIDATION)", async () => {
    const { w, record } = await world();
    const tx = await record();
    const ana = w.membershipOf(w.casa, ANA);
    const target = { organizerId: w.casa, transactionId: tx.transactionId };
    for (const ownership of [member(ana), { ownership: "individual" }, null]) {
      expect(await changeOwnership({ ...target, ownership }, w.depsFor(ANA).deps)).toMatchObject({
        ok: false,
        error: { code: "VALIDATION" },
      });
    }
  });

  it("refuses a person who is not an active member of the organizer (BR1.3)", async () => {
    const { w, record } = await world();
    const tx = await record();
    // Ana's membership of Pessoal: real, active, but of another organizer.
    const elsewhere = w.membershipOf(w.pessoal, ANA);
    expect(
      await changeOwnership(
        { organizerId: w.casa, transactionId: tx.transactionId, ownership: member(elsewhere) },
        w.depsFor(ANA).deps,
      ),
    ).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "ownership.memberInvalid" },
    });
  });

  it("refuses any choice in Pessoal (BR1.2)", async () => {
    const { w, record } = await world();
    const tx = await record({}, w.pessoal);
    expect(
      await changeOwnership(
        { organizerId: w.pessoal, transactionId: tx.transactionId, ownership: AUTHOR },
        w.depsFor(ANA).deps,
      ),
    ).toMatchObject({ ok: false, error: { code: "VALIDATION" } });
  });

  it("answers NOT_FOUND for an unknown expense and for a non-member", async () => {
    const { w, record } = await world();
    const tx = await record();
    expect(
      await changeOwnership(
        { organizerId: w.casa, transactionId: randomUUID(), ownership: AUTHOR },
        w.depsFor(ANA).deps,
      ),
    ).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
    expect(
      await changeOwnership(
        { organizerId: w.casa, transactionId: tx.transactionId, ownership: AUTHOR },
        w.depsFor(BETO).deps,
      ),
    ).toMatchObject({ ok: false });
  });

  it("'só este mês' changes the occurrence alone; 'este e os próximos' the series and later months (BR5.3)", async () => {
    const { w, caio, record } = await world();
    await record({ recurring: true, occurredOn: "2026-01-10" });
    await w.depsFor(ANA).repos.series.ensureMonth(w.casa, "2026-03");
    const occurrence = (month: string) =>
      w.store.transactions.find((t) => t.recurringSeriesId && t.occurrenceMonth === month)!;
    const only = await changeOwnership(
      {
        organizerId: w.casa,
        transactionId: occurrence("2026-01").transactionId,
        ownership: AUTHOR,
        scope: "only",
      },
      w.depsFor(ANA).deps,
    );
    expect(only.ok).toBe(true);
    expect(occurrence("2026-01").ownership).toBe("author");
    expect(occurrence("2026-02").ownership).toBe("split");

    const forward = await changeOwnership(
      {
        organizerId: w.casa,
        transactionId: occurrence("2026-02").transactionId,
        ownership: member(caio),
        scope: "forward",
      },
      w.depsFor(ANA).deps,
    );
    expect(forward.ok).toBe(true);
    expect(occurrence("2026-01").ownership).toBe("author");
    for (const month of ["2026-02", "2026-03"]) {
      expect(occurrence(month)).toMatchObject({ ownership: "member", ownerMembershipId: caio });
    }
    expect(w.store.series[0]).toMatchObject({ ownership: "member", confirmationStatus: "pending" });
  });

  it("an installment changes the whole purchase, keeping the ids", async () => {
    const { w, record } = await world();
    const cardId = await addCard(w, ANA);
    await record({ installments: { cardId, count: 3 } });
    const ids = w.store.transactions.map((t) => t.transactionId);
    const result = await changeOwnership(
      { organizerId: w.casa, transactionId: ids[0]!, ownership: AUTHOR },
      w.depsFor(ANA).deps,
    );
    expect(result.ok).toBe(true);
    expect(w.store.transactions.map((t) => t.transactionId)).toEqual(ids);
    expect(new Set(w.store.transactions.map((t) => t.ownership))).toEqual(new Set(["author"]));
    expect(w.store.purchases[0]!.ownership).toBe("author");
  });
});
