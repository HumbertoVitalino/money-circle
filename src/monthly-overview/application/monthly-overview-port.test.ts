import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { recordTransaction } from "@/ledger/application/record-transaction";
import { ANA, BETO, CAIO, createLedgerWorld, type LedgerWorld } from "@/testing/ledger-harness";
import { createMonthlyOverviewPort } from "./monthly-overview-port";

// BR19.7, NFR3.23, NFR10.13, AC4.4.1: the balances of the switcher (contract 6).
async function world() {
  const w = await createLedgerWorld("2026-11-20T15:00:00.000Z");
  const record = async (organizerId: string, category: string, extra: Record<string, unknown>) => {
    const kind = (extra.kind as "expense" | "income" | undefined) ?? "expense";
    const result = await recordTransaction(
      {
        organizerId,
        amountCents: 10_000,
        categoryId: w.category(organizerId, category, kind),
        idempotencyKey: randomUUID(),
        ...extra,
      },
      w.depsFor(ANA).deps,
    );
    if (!result.ok) throw new Error(`setup failed: ${result.error.reason}`);
  };
  return { w, record };
}

function portFor(w: LedgerWorld, personId: string) {
  const { organizers, ledger } = w.depsFor(personId);
  return createMonthlyOverviewPort({ organizers, ledger });
}

describe("getMonthBalances (BR19.7)", () => {
  it("answers the balance of the month of Pessoal and Casa, negative included (AC4.4.1)", async () => {
    const { w, record } = await world();
    await record(w.pessoal, "Salário", { kind: "income", amountCents: 500_000 });
    await record(w.pessoal, "Mercado", { amountCents: 120_000 });
    await record(w.casa, "Moradia", { amountCents: 210_000 });
    expect(await portFor(w, ANA).getMonthBalances([w.pessoal, w.casa], "2026-11")).toEqual({
      ok: true,
      value: [
        { organizerId: w.pessoal, balanceCents: 380_000 },
        { organizerId: w.casa, balanceCents: -210_000 },
      ],
    });
  });

  it("silently leaves out the organizers of other people, duplicates and non-ids (NFR3.23)", async () => {
    const { w } = await world();
    const betoPessoal = w.store.organizers.find((o) => o.personalOwnerId === BETO)!.id;
    expect(
      await portFor(w, CAIO).getMonthBalances(
        [w.casa, w.pessoal, betoPessoal, w.casa, "x"],
        "2026-11",
      ),
    ).toEqual({ ok: true, value: [{ organizerId: w.casa, balanceCents: 0 }] });
    expect(await portFor(w, BETO).getMonthBalances([w.casa], "2026-11")).toEqual({
      ok: true,
      value: [],
    });
  });

  it("leaves out an organizer the person left", async () => {
    const { w } = await world();
    const caio = w.store.memberships.find((m) => m.organizerId === w.casa && m.personId === CAIO)!;
    caio.status = "ended";
    expect(await portFor(w, CAIO).getMonthBalances([w.casa], "2026-11")).toEqual({
      ok: true,
      value: [],
    });
  });

  it("answers none for no organizer and refuses a malformed month", async () => {
    const { w } = await world();
    expect(await portFor(w, ANA).getMonthBalances([], "2026-11")).toEqual({ ok: true, value: [] });
    expect(await portFor(w, ANA).getMonthBalances([w.casa], "11/2026")).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "month.invalid" },
    });
  });

  it("returns the error of the Ledger and lets a database failure reach the caller", async () => {
    const { w } = await world();
    const { organizers } = w.depsFor(ANA);
    const refused = createMonthlyOverviewPort({
      organizers,
      ledger: {
        getMonthTotalsByOrganizer: async () =>
          ({ ok: false, error: { code: "NOT_FOUND", reason: "organizer.not_found" } }) as const,
      },
    });
    expect(await refused.getMonthBalances([w.casa], "2026-11")).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    const broken = createMonthlyOverviewPort({
      organizers,
      ledger: {
        getMonthTotalsByOrganizer: async () => {
          throw new Error("connection lost");
        },
      },
    });
    await expect(broken.getMonthBalances([w.casa], "2026-11")).rejects.toThrow("connection lost");
  });
});
