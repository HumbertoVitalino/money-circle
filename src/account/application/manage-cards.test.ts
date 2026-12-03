import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { inMemoryRepositories } from "@/testing/in-memory";
import { ANA, BETO, createLedgerWorld } from "@/testing/ledger-harness";
import { archiveCard, createCard, listCards, restoreCard, updateCard } from "./manage-cards";

async function world() {
  const w = await createLedgerWorld();
  const depsOf = (personId: string) => ({
    personId,
    cards: inMemoryRepositories(w.store, personId).cards,
    now: w.store.now,
  });
  return { w, depsOf };
}

describe("cards screen (T9, F6, BR16.1–BR16.3)", () => {
  it("creates a card with a trimmed name and lists it (AC2.11.1)", async () => {
    const { depsOf } = await world();
    const created = await createCard({ name: "  Nubank ", closingDay: 5 }, depsOf(ANA));
    expect(created).toMatchObject({
      ok: true,
      value: { name: "Nubank", closingDay: 5, archived: false },
    });
    expect(await listCards(depsOf(ANA))).toMatchObject({ ok: true, value: [{ name: "Nubank" }] });
  });

  it("refuses an empty name and a closing day outside 1 to 31 (AC2.11.2)", async () => {
    const { w, depsOf } = await world();
    expect(await createCard({ name: " ", closingDay: 5 }, depsOf(ANA))).toMatchObject({
      error: { reason: "card.nameRequired" },
    });
    expect(await createCard({ name: "Inter", closingDay: 32 }, depsOf(ANA))).toMatchObject({
      error: { reason: "card.closingDay" },
    });
    expect(w.store.cards).toEqual([]);
  });

  it("renames and changes the closing day, archives and restores, archived ones last", async () => {
    const { depsOf } = await world();
    const first = await createCard({ name: "Nubank", closingDay: 5 }, depsOf(ANA));
    await createCard({ name: "Inter", closingDay: 20 }, depsOf(ANA));
    if (!first.ok) throw new Error("setup failed");
    const cardId = first.value.cardId;
    expect(await updateCard({ cardId, name: "Roxinho", closingDay: 7 }, depsOf(ANA))).toMatchObject(
      {
        ok: true,
        value: { name: "Roxinho", closingDay: 7 },
      },
    );
    expect(await archiveCard({ cardId }, depsOf(ANA))).toMatchObject({ value: { archived: true } });
    const listed = await listCards(depsOf(ANA));
    expect(listed.ok && listed.value.map((c) => [c.name, c.archived])).toEqual([
      ["Inter", false],
      ["Roxinho", true],
    ]);
    expect(await restoreCard({ cardId }, depsOf(ANA))).toMatchObject({
      value: { archived: false },
    });
  });

  it("answers NOT_FOUND for a card of someone else, which stays untouched (BR16.2)", async () => {
    const { w, depsOf } = await world();
    const created = await createCard({ name: "Nubank", closingDay: 5 }, depsOf(ANA));
    if (!created.ok) throw new Error("setup failed");
    const cardId = created.value.cardId;
    const beto = depsOf(BETO);
    expect(await updateCard({ cardId, name: "X", closingDay: 1 }, beto)).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(await archiveCard({ cardId }, beto)).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await restoreCard({ cardId: "x" }, beto)).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(
      await updateCard({ cardId: randomUUID(), name: "X", closingDay: 1 }, beto),
    ).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await listCards(beto)).toEqual({ ok: true, value: [] });
    expect(w.store.cards[0]).toMatchObject({ name: "Nubank", archivedAt: null });
  });
});
