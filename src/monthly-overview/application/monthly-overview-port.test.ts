import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { recordTransaction } from "@/ledger/application/record-transaction";
import { ANA, BETO, CAIO, createLedgerWorld, type LedgerWorld } from "@/testing/ledger-harness";
import { createMonthlyOverviewPort, createMonthlyOverviewPortV2 } from "./monthly-overview-port";

// BR19.7, NFR3.23, NFR10.13, AC4.4.1: the balances of the switcher (contract 6).
async function world() {
  const w = await createLedgerWorld("2026-11-20T15:00:00.000Z");
  const record = async (organizerId: string, category: string, extra: Record<string, unknown>) => {
    const result = await recordTransaction(
      {
        organizerId,
        amountCents: 10_000,
        categoryId: w.category(organizerId, category),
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
  it("answers the balance of the month of Pessoal and Casa: minus the expenses (AC4.4.1; intent 261206 BR4.1)", async () => {
    const { w, record } = await world();
    await record(w.pessoal, "Mercado", { amountCents: 120_000 });
    await record(w.casa, "Moradia", { amountCents: 210_000 });
    expect(await portFor(w, ANA).getMonthBalances([w.pessoal, w.casa], "2026-11")).toEqual({
      ok: true,
      value: [
        { organizerId: w.pessoal, balanceCents: -120_000 },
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

describe("getMonthExpenseTotals (contract 4 of intent 261206, U4; BR7.1 to BR7.4)", () => {
  function portV2For(w: LedgerWorld, personId: string) {
    const { organizers, ledger } = w.depsFor(personId);
    return createMonthlyOverviewPortV2({ organizers, ledger });
  }

  it("answers the month's expenses of each organizer and what was left out, never a balance", async () => {
    const { w, record } = await world();
    const caio = w.membershipOf(w.casa, CAIO);
    await record(w.pessoal, "Mercado", { amountCents: 120_000 });
    await record(w.casa, "Moradia", { amountCents: 210_000 });
    await record(w.casa, "Moradia", {
      amountCents: 15_000,
      ownership: { ownership: "member", ownerMembershipId: caio },
    });
    const totals = await portV2For(w, ANA).getMonthExpenseTotals([w.pessoal, w.casa], "2026-11");
    expect(totals).toEqual({
      ok: true,
      value: [
        { organizerId: w.pessoal, expenseCents: 120_000, outsideTotalCents: 0 },
        { organizerId: w.casa, expenseCents: 210_000, outsideTotalCents: 15_000 },
      ],
    });
    expect(JSON.stringify(totals)).not.toContain("balance");
  });

  it("silently leaves out the organizers of other people and refuses a malformed month", async () => {
    const { w } = await world();
    expect(await portV2For(w, BETO).getMonthExpenseTotals([w.casa], "2026-11")).toEqual({
      ok: true,
      value: [],
    });
    expect(await portV2For(w, ANA).getMonthExpenseTotals([w.casa], "2026-13")).toMatchObject({
      error: { code: "VALIDATION", reason: "month.invalid" },
    });
  });

  it("returns the error of the Ledger as it is", async () => {
    const { w } = await world();
    const port = createMonthlyOverviewPortV2({
      organizers: w.depsFor(ANA).organizers,
      ledger: {
        getMonthTotalsByOrganizer: async () =>
          ({ ok: false, error: { code: "NOT_FOUND", reason: "organizer.not_found" } }) as const,
      },
    });
    expect(await port.getMonthExpenseTotals([w.casa], "2026-11")).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });
});
