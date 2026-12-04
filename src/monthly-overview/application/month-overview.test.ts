import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { recordTransaction } from "@/ledger/application/record-transaction";
import { inMemoryRepositories } from "@/testing/in-memory";
import { ANA, BETO, CAIO, createLedgerWorld, type LedgerWorld } from "@/testing/ledger-harness";
import { balanceOf, readMonthOverview, readMonthSummary } from "./month-overview";

// BR19.1–BR19.5, BR19.12, NFR1.17, NFR1.18: the summary over the real ports and the in-memory
// repositories (unit-test-instructions: "portas falsas ... de src/testing/in-memory.ts").
async function world() {
  const w = await createLedgerWorld("2026-11-20T15:00:00.000Z");
  const record = async (
    organizerId: string,
    category: string,
    extra: Record<string, unknown>,
    personId = ANA,
  ) => {
    const kind = (extra.kind as "expense" | "income" | undefined) ?? "expense";
    const result = await recordTransaction(
      {
        organizerId,
        amountCents: 10_000,
        categoryId: w.category(organizerId, category, kind),
        idempotencyKey: randomUUID(),
        ...extra,
      },
      w.depsFor(personId).deps,
    );
    if (!result.ok) throw new Error(`setup failed: ${result.error.reason}`);
  };
  return { w, record };
}

function overviewDeps(w: LedgerWorld, personId = ANA) {
  const { ledger, categories } = w.depsFor(personId);
  return { ledger, categories };
}

describe("readMonthSummary (BR19.1, AC3.1.1)", () => {
  it("answers the balance of the month: entradas − saídas, in integer cents", async () => {
    const { w, record } = await world();
    await record(w.pessoal, "Salário", { kind: "income", amountCents: 500_000 });
    await record(w.pessoal, "Moradia", { amountCents: 376_544 });
    expect(await readMonthSummary(overviewDeps(w), w.pessoal, "2026-11")).toEqual({
      ok: true,
      value: {
        organizerId: w.pessoal,
        month: "2026-11",
        incomeCents: 500_000,
        expenseCents: 376_544,
        balanceCents: 123_456,
      },
    });
  });

  it("answers a negative balance, and NOT_FOUND to a non-member (BR19.12)", async () => {
    const { w, record } = await world();
    await record(w.casa, "Moradia", { amountCents: 5_000 });
    expect(await readMonthSummary(overviewDeps(w, CAIO), w.casa, "2026-11")).toMatchObject({
      ok: true,
      value: { balanceCents: -5_000 },
    });
    expect(await readMonthSummary(overviewDeps(w, BETO), w.casa, "2026-11")).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(() => balanceOf({ incomeCents: 0.5, expenseCents: 0 })).toThrow();
  });
});

describe("readMonthOverview (BR19.3–BR19.5, NFR1.18)", () => {
  it("brings the bars with exact percents and Outras with R$ 0,00 holding the remainder (Q2)", async () => {
    const { w, record } = await world();
    for (const category of ["Mercado", "Lazer", "Contas"]) {
      await record(w.pessoal, category, { amountCents: 100 });
    }
    const overview = await readMonthOverview(overviewDeps(w), w.pessoal, "2026-11");
    expect(overview.ok).toBe(true);
    if (!overview.ok) return;
    expect(overview.value.categories.map((c) => [c.name, c.totalCents, c.percent])).toEqual([
      ["Contas", 100, 33],
      ["Lazer", 100, 33],
      ["Mercado", 100, 33],
      ["Outras", 0, 1],
    ]);
    expect(overview.value.summary).toMatchObject({ expenseCents: 300, balanceCents: -300 });
  });

  it("gives the remainder to the largest bar without Outras, keeping archived names (FR3.3)", async () => {
    const { w, record } = await world();
    await record(w.casa, "Moradia", { amountCents: 200 });
    await record(w.casa, "Mercado", { amountCents: 100 });
    await inMemoryRepositories(w.store, ANA).categories.archive(
      w.casa,
      w.category(w.casa, "Mercado"),
    );
    const overview = await readMonthOverview(overviewDeps(w), w.casa, "2026-11");
    expect(overview.ok && overview.value.categories.map((c) => [c.name, c.percent])).toEqual([
      ["Moradia", 67],
      ["Mercado", 33],
    ]);
  });

  it("ensures each month of the window and keeps only the months with transactions (AC3.3.2)", async () => {
    const { w, record } = await world();
    await record(w.pessoal, "Moradia", { occurredOn: "2026-08-10", recurring: true });
    await record(w.pessoal, "Mercado", { occurredOn: "2026-04-01" }); // outside the window
    const overview = await readMonthOverview(overviewDeps(w), w.pessoal, "2026-11");
    expect(overview.ok && overview.value.months.map((m) => [m.month, m.expenseCents])).toEqual([
      ["2026-08", 10_000],
      ["2026-09", 10_000],
      ["2026-10", 10_000],
      ["2026-11", 10_000],
    ]);
  });

  it("answers no bars for a month without expenses (AC3.2.2)", async () => {
    const { w, record } = await world();
    await record(w.pessoal, "Salário", { kind: "income", amountCents: 1_000 });
    const overview = await readMonthOverview(overviewDeps(w), w.pessoal, "2026-11");
    expect(overview).toMatchObject({
      ok: true,
      value: {
        categories: [],
        months: [{ month: "2026-11", incomeCents: 1_000, expenseCents: 0 }],
      },
    });
  });

  it("refuses a non-member and a malformed month", async () => {
    const { w } = await world();
    expect(await readMonthOverview(overviewDeps(w, BETO), w.casa, "2026-11")).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
    expect(await readMonthOverview(overviewDeps(w), w.casa, "2026-13")).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "month.invalid" },
    });
  });

  it("stops at the first failing port and returns its error", async () => {
    const { w, record } = await world();
    await record(w.pessoal, "Mercado", { amountCents: 100 });
    const deps = overviewDeps(w);
    const failing = {
      ledger: deps.ledger,
      categories: {
        ...deps.categories,
        getCategoryNames: async () =>
          ({ ok: false, error: { code: "NOT_FOUND", reason: "organizer.not_found" } }) as const,
      },
    };
    expect(await readMonthOverview(failing, w.pessoal, "2026-11")).toMatchObject({
      ok: false,
      error: { code: "NOT_FOUND" },
    });
  });
});
