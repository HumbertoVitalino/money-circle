import { describe, expect, it } from "vitest";
import { createInMemoryStore, inMemoryIncomeSources } from "@/testing/in-memory";
import { createPersonalIncomePort } from "./personal-income-port";

// Intent 261206, U1 (F1–F5; BR1.1–BR1.9, AC1.1.1–AC1.1.5): PersonalIncomePortV1 over the
// in-memory repository, as the person of the transaction.

const ANA = "1d6e1c55-9b7a-4a4e-8d2f-3c4b5a6d7e8f";
const BETO = "2e7f2d66-ac8b-4b5f-9e30-4d5c6b7e8f90";
const NOW = "2026-12-10T15:00:00.000Z";

function world(now = NOW) {
  const store = createInMemoryStore();
  store.now = () => new Date(now);
  for (const personId of [ANA, BETO]) {
    store.profiles.push({
      personId,
      displayName: personId === ANA ? "Ana" : "Beto",
      email: `${personId}@example.com`,
      activatedAt: new Date(0),
      createdAt: new Date(0),
    });
  }
  const portOf = (personId: string) =>
    createPersonalIncomePort({ sources: inMemoryIncomeSources(store, personId), now: store.now });
  return { store, portOf };
}

describe("createSource (F1, BR1.1–BR1.4)", () => {
  it("creates the source with its first amount from the start month, current month by default", async () => {
    const { store, portOf } = world();
    const created = await portOf(ANA).createSource({
      name: "  Salário ",
      defaultCents: 500_000,
      startMonth: "2026-09",
    });
    expect(created).toMatchObject({
      ok: true,
      value: {
        name: "Salário",
        startMonth: "2026-09",
        endMonth: null,
        currentDefaultCents: 500_000,
      },
    });
    expect(store.incomeAmounts).toEqual([
      {
        sourceId: created.ok ? created.value.sourceId : "",
        fromMonth: "2026-09",
        amountCents: 500_000,
      },
    ]);
    const now = await portOf(ANA).createSource({ name: "Bico", defaultCents: 1, startMonth: "" });
    expect(now.ok && now.value.startMonth).toBe("2026-12");
  });

  it.each([
    [{ name: "" }, "incomeSource.name"],
    [{ defaultCents: 0 }, "incomeSource.amount"],
    [{ defaultCents: 1_000_000_000 }, "incomeSource.amount"],
    [{ startMonth: "2027-01" }, "incomeSource.startMonth"],
    [{ startMonth: "1999-12" }, "incomeSource.startMonth"],
  ])("refuses %j with %s, writing nothing (AC1.1.3)", async (change, reason) => {
    const { store, portOf } = world();
    const result = await portOf(ANA).createSource({
      name: "Salário",
      defaultCents: 1_000,
      startMonth: "2026-12",
      ...change,
    });
    expect(result).toMatchObject({ ok: false, error: { code: "VALIDATION", reason } });
    expect(store.incomeSources).toEqual([]);
  });

  it("accepts the 20th open source and refuses the 21st; an ended one does not count (AC1.1.5)", async () => {
    const { store, portOf } = world();
    const port = portOf(ANA);
    for (let i = 0; i < 20; i += 1) {
      expect(
        (await port.createSource({ name: `F${i}`, defaultCents: 100, startMonth: "2026-01" })).ok,
      ).toBe(true);
    }
    expect(
      await port.createSource({ name: "F21", defaultCents: 100, startMonth: "2026-01" }),
    ).toMatchObject({ error: { code: "VALIDATION", reason: "incomeSource.limit" } });
    await port.endSource(store.incomeSources[0]!.sourceId, "2026-06");
    expect(
      (await port.createSource({ name: "F21", defaultCents: 100, startMonth: "2026-01" })).ok,
    ).toBe(true);
  });

  it("fails without the profile row (an account deletion under way)", async () => {
    const { store, portOf } = world();
    store.profiles = [];
    await expect(
      portOf(ANA).createSource({ name: "X", defaultCents: 1, startMonth: "2026-12" }),
    ).rejects.toMatchObject({ name: "MissingProfileError", code: "42501" });
  });
});

describe("changeSourceDefault (F2, BR1.6, AC1.1.4)", () => {
  it("applies from the current month on, replacing a change in the same month", async () => {
    const { store, portOf } = world();
    const created = await portOf(ANA).createSource({
      name: "Salário",
      defaultCents: 500_000,
      startMonth: "2026-09",
    });
    const sourceId = created.ok ? created.value.sourceId : "";
    await portOf(ANA).changeSourceDefault(sourceId, 550_000);
    expect(await portOf(ANA).changeSourceDefault(sourceId, 600_000)).toMatchObject({
      ok: true,
      value: { currentDefaultCents: 600_000 },
    });
    expect(store.incomeAmounts.map((a) => [a.fromMonth, a.amountCents])).toEqual([
      ["2026-09", 500_000],
      ["2026-12", 600_000],
    ]);
    const november = await portOf(ANA).getMonthIncome("2026-11");
    expect(november.ok && november.value.splitIncomeCents).toBe(500_000);
  });

  it("refuses an invalid amount, a source ended before the current month and another person's source", async () => {
    const { portOf } = world();
    const created = await portOf(ANA).createSource({
      name: "Salário",
      defaultCents: 500_000,
      startMonth: "2026-09",
    });
    const sourceId = created.ok ? created.value.sourceId : "";
    expect(await portOf(ANA).changeSourceDefault(sourceId, 0)).toMatchObject({
      error: { reason: "incomeSource.amount" },
    });
    expect(await portOf(BETO).changeSourceDefault(sourceId, 1)).toMatchObject({
      error: { code: "NOT_FOUND", reason: "incomeSource.not_found" },
    });
    expect(await portOf(ANA).changeSourceDefault("not-a-uuid", 1)).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    await portOf(ANA).endSource(sourceId, "2026-11");
    expect(await portOf(ANA).changeSourceDefault(sourceId, 1)).toMatchObject({
      error: { code: "VALIDATION", reason: "incomeSource.ended" },
    });
  });
});

describe("endSource and deleteSource (F3, F4, BR1.7, BR1.8, AC1.1.5)", () => {
  it("ends at the month before, ends again moving the end, refuses a month not after the start", async () => {
    const { portOf } = world();
    const created = await portOf(ANA).createSource({
      name: "Aluguel",
      defaultCents: 120_000,
      startMonth: "2026-09",
    });
    const sourceId = created.ok ? created.value.sourceId : "";
    expect(await portOf(ANA).endSource(sourceId, "2027-02")).toEqual({
      ok: true,
      value: undefined,
    });
    expect(await portOf(ANA).endSource(sourceId, "2026-11")).toEqual({
      ok: true,
      value: undefined,
    });
    const listed = await portOf(ANA).listMySources();
    expect(listed.ok && listed.value[0]).toMatchObject({ endMonth: "2026-10" });
    const months = await portOf(ANA).getMonthlyIncomeTotals("2026-09", "2026-12");
    expect(months.ok && months.value.map((m) => m.totalIncomeCents)).toEqual([
      120_000, 120_000, 0, 0,
    ]);
    expect(await portOf(ANA).endSource(sourceId, "2026-09")).toMatchObject({
      error: { reason: "incomeSource.endMonth" },
    });
    expect(await portOf(BETO).endSource(sourceId, "2027-01")).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });

  it("deletes the source and all its amounts; another person's is NOT_FOUND", async () => {
    const { store, portOf } = world();
    const created = await portOf(ANA).createSource({
      name: "Bico",
      defaultCents: 10_000,
      startMonth: "2026-10",
    });
    const sourceId = created.ok ? created.value.sourceId : "";
    await portOf(ANA).changeSourceDefault(sourceId, 20_000);
    expect(await portOf(BETO).deleteSource(sourceId)).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(await portOf(ANA).deleteSource(sourceId)).toEqual({ ok: true, value: undefined });
    expect(store.incomeSources).toEqual([]);
    expect(store.incomeAmounts).toEqual([]);
    expect(await portOf(ANA).deleteSource(sourceId)).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });
});

describe("getMonthIncome and getMonthlyIncomeTotals (F5, BR1.5, BR1.9, AC1.1.1, AC1.1.2)", () => {
  it("sums two sources, only the caller's, and a source created in December counts in February", async () => {
    const { portOf } = world();
    await portOf(ANA).createSource({
      name: "Salário",
      defaultCents: 300_000,
      startMonth: "2026-12",
    });
    await portOf(ANA).createSource({
      name: "Aluguel",
      defaultCents: 200_000,
      startMonth: "2026-12",
    });
    await portOf(BETO).createSource({ name: "Outro", defaultCents: 999, startMonth: "2026-12" });
    const february = await portOf(ANA).getMonthIncome("2027-02");
    expect(february).toMatchObject({
      ok: true,
      value: {
        month: "2027-02",
        oneOffs: [],
        splitIncomeCents: 500_000,
        totalIncomeCents: 500_000,
      },
    });
    expect(
      february.ok &&
        february.value.sources.map((s) => [
          s.name,
          s.defaultCents,
          s.adjustedCents,
          s.effectiveCents,
        ]),
    ).toEqual([
      ["Salário", 300_000, null, 300_000],
      ["Aluguel", 200_000, null, 200_000],
    ]);
    const before = await portOf(ANA).getMonthIncome("2026-11");
    expect(before.ok && before.value).toMatchObject({ sources: [], totalIncomeCents: 0 });
  });

  it("answers one entry per month and refuses an invalid, inverted or too long range", async () => {
    const { portOf } = world();
    await portOf(ANA).createSource({
      name: "Salário",
      defaultCents: 300_000,
      startMonth: "2026-11",
    });
    expect(await portOf(ANA).getMonthlyIncomeTotals("2026-10", "2026-12")).toEqual({
      ok: true,
      value: [
        { month: "2026-10", totalIncomeCents: 0 },
        { month: "2026-11", totalIncomeCents: 300_000 },
        { month: "2026-12", totalIncomeCents: 300_000 },
      ],
    });
    expect(await portOf(ANA).getMonthIncome("2026-13")).toMatchObject({
      error: { reason: "month.invalid" },
    });
    expect(await portOf(ANA).getMonthlyIncomeTotals("2026-12", "2026-10")).toMatchObject({
      error: { reason: "range.inverted" },
    });
    expect(await portOf(ANA).getMonthlyIncomeTotals("2016-12", "2026-12")).toMatchObject({
      error: { reason: "range.tooLong" },
    });
  });
});
