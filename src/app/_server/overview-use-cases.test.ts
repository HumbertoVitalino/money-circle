import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { recordTransaction } from "@/ledger/application/record-transaction";
import type { LedgerPortV2 } from "@/ledger/contracts/ledger-port.v2";
import { fail } from "@/shared-kernel/result";
import { addCard, ANA, createLedgerWorld, type LedgerWorld } from "@/testing/ledger-harness";
import { readSummaryWith } from "./overview-use-cases";
import { forwardMonthOf, readHomeWith } from "./use-cases";

// Intent 261209 (FR3.1, FR3.2, FR3.4, NFR3, NFR4): the Início and the Resumo reach future months
// up to the organizer's limit, over the real ports and the in-memory repositories of
// src/testing/in-memory.ts, with the clock at 20/11/2026 in São Paulo.
const NOW = "2026-11-20T15:00:00.000Z";

async function world() {
  const w = await createLedgerWorld(NOW);
  const ana = w.depsFor(ANA);
  const lastUsed = await ana.organizers.getLastUsedOrganizer();
  if (!lastUsed.ok) throw new Error("no organizer in use");
  const organizerId = lastUsed.value;
  const category = w.category(organizerId, organizerId === w.casa ? "Moradia" : "Mercado");
  const record = async (extra: Record<string, unknown> = {}) => {
    const result = await recordTransaction(
      {
        organizerId,
        amountCents: 30_000,
        categoryId: category,
        idempotencyKey: randomUUID(),
        ...extra,
      },
      ana.deps,
    );
    if (!result.ok) throw new Error(`setup failed: ${result.error.reason}`);
  };
  /** The home's and the summary's ports, with ensureMonth watched. */
  const services = () => {
    const ensureMonth = vi.spyOn(ana.ledger, "ensureMonth");
    const range = vi.spyOn(ana.ledger, "getTransactionMonthRange");
    return {
      services: {
        account: ana.account,
        organizers: ana.organizers,
        categories: ana.categories,
        ledger: ana.ledger,
        cards: ana.cards,
      },
      ensureMonth,
      range,
    };
  };
  return { w, organizerId, record, services };
}

/** The last month with a transaction of the organizer, read straight from the store. */
function lastStoredMonth(w: LedgerWorld, organizerId: string): string {
  const dates = w.store.transactions
    .filter((t) => t.organizerId === organizerId)
    .map((t) => t.occurredOn)
    .sort();
  return dates.at(-1)!.slice(0, 7);
}

describe("forwardMonthOf (intent 261209, FR3.1, FR3.2)", () => {
  it("reaches the month after the current one without anything dated in the future", async () => {
    const { w, organizerId, record } = await world();
    await record();
    const result = await forwardMonthOf(
      w.depsFor(ANA).ledger,
      organizerId,
      "2026-12",
      new Date(NOW),
    );
    expect(result).toEqual({ ok: true, value: { month: "2026-12", lastMonth: "2026-12" } });
  });

  it("falls back to the current month for a month after the limit or a malformed one", async () => {
    const { w, organizerId } = await world();
    const ledger = w.depsFor(ANA).ledger;
    for (const wrong of ["2027-01", "2099-01", "2026-13", undefined]) {
      expect(await forwardMonthOf(ledger, organizerId, wrong, new Date(NOW))).toEqual({
        ok: true,
        value: { month: "2026-11", lastMonth: "2026-12" },
      });
    }
  });

  it("passes the failure of the read on, without resolving any month", async () => {
    const ledger: Pick<LedgerPortV2, "getTransactionMonthRange"> = {
      getTransactionMonthRange: async () => fail("NOT_FOUND", "organizer.notMember"),
    };
    const result = await forwardMonthOf(ledger, randomUUID(), "2026-12", new Date(NOW));
    expect(result.ok).toBe(false);
  });
});

describe("the Início in a future month (intent 261209, FR3.1, FR3.2, FR3.4)", () => {
  it("opens the month of the last installment, with lastMonth, in one read of the range", async () => {
    const { w, organizerId, record, services } = await world();
    const cardId = await addCard(w, ANA);
    await record({ amountCents: 30_000, installments: { cardId, count: 3 } });
    const last = lastStoredMonth(w, organizerId);
    expect(last >= "2027-01").toBe(true);

    const { services: ports, range } = services();
    const home = await readHomeWith(ports, new Date(NOW), { month: last });
    expect(home).toMatchObject({
      ok: true,
      value: { month: last, currentMonth: "2026-11", lastMonth: last },
    });
    if (!home.ok) return;
    expect(home.value.page.items.map((i) => i.installment?.number)).toEqual([3]);
    // NFR3: the limit adds a single read, the existing month range of the organizer.
    expect(range).toHaveBeenCalledTimes(1);
    expect(range).toHaveBeenCalledWith([organizerId]);
  });

  it("shows the recurring bills of the next month, written when it opens (FR3.4)", async () => {
    const { organizerId, record, services } = await world();
    await record({ occurredOn: "2026-11-10", recurring: true, description: "Aluguel" });
    const { services: ports, ensureMonth } = services();
    const home = await readHomeWith(ports, new Date(NOW), { month: "2026-12" });
    expect(home.ok && home.value.month).toBe("2026-12");
    expect(ensureMonth).toHaveBeenCalledWith(organizerId, "2026-12");
    if (!home.ok) return;
    expect(home.value.page.items).toHaveLength(1);
    expect(home.value.page.items[0]).toMatchObject({
      occurredOn: "2026-12-10",
      description: "Aluguel",
      recurring: true,
    });
    expect(home.value.lastMonth).toBe("2026-12");
  });

  it("goes back to the current month for a month after the limit, never ensuring it (NFR4)", async () => {
    const { organizerId, record, services } = await world();
    await record({ occurredOn: "2026-11-10", recurring: true });
    const { services: ports, ensureMonth } = services();
    const home = await readHomeWith(ports, new Date(NOW), { month: "2027-06" });
    expect(home).toMatchObject({ ok: true, value: { month: "2026-11", lastMonth: "2026-12" } });
    expect(ensureMonth).toHaveBeenCalledTimes(1);
    expect(ensureMonth).toHaveBeenCalledWith(organizerId, "2026-11");
    expect(ensureMonth).not.toHaveBeenCalledWith(organizerId, "2027-06");
  });
});

describe("the Resumo in a future month (intent 261209, FR3.1, FR3.2)", () => {
  it("reads the summary of a future month up to the limit, with lastMonth", async () => {
    const { w, organizerId, record, services } = await world();
    const cardId = await addCard(w, ANA);
    await record({ amountCents: 30_000, installments: { cardId, count: 3 } });
    const last = lastStoredMonth(w, organizerId);
    const { services: ports } = services();
    const summary = await readSummaryWith(ports, { month: last }, new Date(NOW));
    expect(summary).toMatchObject({
      ok: true,
      value: {
        month: last,
        currentMonth: "2026-11",
        lastMonth: last,
        overview: { summary: { month: last, expenseCents: 10_000 } },
      },
    });
  });

  it("falls back to the current month after the limit, never ensuring that month (NFR4)", async () => {
    const { organizerId, record, services } = await world();
    await record();
    const { services: ports, ensureMonth } = services();
    const summary = await readSummaryWith(ports, { month: "2027-03" }, new Date(NOW));
    expect(summary).toMatchObject({ ok: true, value: { month: "2026-11", lastMonth: "2026-12" } });
    expect(ensureMonth).not.toHaveBeenCalledWith(organizerId, "2027-03");
    expect(ensureMonth).not.toHaveBeenCalledWith(organizerId, "2027-01");
  });
});
