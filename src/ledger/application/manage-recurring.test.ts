import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { inMemoryRepositories } from "@/testing/in-memory";
import { ANA, BETO, CAIO, createLedgerWorld } from "@/testing/ledger-harness";
import { endRecurring, listRecurring } from "./manage-recurring";
import { recordTransaction } from "./record-transaction";

async function world() {
  const w = await createLedgerWorld("2026-05-20T15:00:00.000Z");
  const record = async (occurredOn: string, description: string | null = null) => {
    const result = await recordTransaction(
      {
        organizerId: w.casa,
        amountCents: 210_000,
        categoryId: w.category(w.casa, "Moradia"),
        idempotencyKey: randomUUID(),
        recurring: true,
        occurredOn,
        description,
      },
      w.depsFor(ANA).deps,
    );
    if (!result.ok) throw new Error("setup failed");
  };
  const depsOf = (personId: string) => {
    const { categories, organizers, repos } = w.depsFor(personId);
    return { categories, organizers, series: repos.series, now: w.store.now };
  };
  return { w, record, depsOf };
}

describe("listRecurring (T11, F5)", () => {
  it("lists the active series of the organizer with the category name", async () => {
    const { w, record, depsOf } = await world();
    await record("2026-01-10", "Aluguel");
    await record("2026-03-15");
    const ended = w.store.series[1]!;
    ended.endMonth = "2026-05";
    const result = await listRecurring({ organizerId: w.casa }, depsOf(CAIO));
    expect(result).toMatchObject({
      ok: true,
      value: [
        {
          amountCents: 210_000,
          categoryName: "Moradia",
          description: "Aluguel",
          dayOfMonth: 10,
          startMonth: "2026-01",
          endMonth: null,
        },
      ],
    });
  });

  it("answers NOT_FOUND to a non-member", async () => {
    const { w, depsOf } = await world();
    expect(await listRecurring({ organizerId: w.casa }, depsOf(BETO))).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });
});

describe("endRecurring (BR15.5, AC2.10.3)", () => {
  it("ends from June: June and later disappear, May stays", async () => {
    const { w, record, depsOf } = await world();
    await record("2026-01-10");
    await inMemoryRepositories(w.store, ANA).series.ensureMonth(w.casa, "2026-08");
    const seriesId = w.store.series[0]!.seriesId;
    expect(
      await endRecurring({ organizerId: w.casa, seriesId, fromMonth: "2026-06" }, depsOf(CAIO)),
    ).toEqual({ ok: true, value: { seriesId, deleted: false } });
    const months = w.store.transactions.map((t) => t.occurrenceMonth).sort();
    expect(months).toEqual(["2026-01", "2026-02", "2026-03", "2026-04", "2026-05"]);
    expect((await listRecurring({ organizerId: w.casa }, depsOf(ANA))).ok).toBe(true);
  });

  it("from the start month, deletes the series and every occurrence", async () => {
    const { w, record, depsOf } = await world();
    await record("2026-01-10");
    const seriesId = w.store.series[0]!.seriesId;
    expect(
      await endRecurring({ organizerId: w.casa, seriesId, fromMonth: "2026-01" }, depsOf(ANA)),
    ).toEqual({ ok: true, value: { seriesId, deleted: true } });
    expect(w.store.series).toEqual([]);
  });

  it("refuses a malformed month, a month before the start, another organizer and a non-member", async () => {
    const { w, record, depsOf } = await world();
    await record("2026-03-10");
    const seriesId = w.store.series[0]!.seriesId;
    const end = (fromMonth: string, personId = ANA, organizerId = w.casa) =>
      endRecurring({ organizerId, seriesId, fromMonth }, depsOf(personId));
    expect(await end("2026-13")).toMatchObject({ error: { reason: "month.invalid" } });
    expect(await end("2026-02")).toMatchObject({ error: { reason: "series.endBeforeStart" } });
    expect(await end("2026-06", ANA, w.pessoal)).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(await end("2026-06", BETO)).toMatchObject({ error: { code: "NOT_FOUND" } });
  });
});
