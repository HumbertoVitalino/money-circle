import { describe, expect, it } from "vitest";
import { createEvent } from "@/platform/events/events.v1";
import { createInMemoryStore, inMemoryIncomeSources } from "@/testing/in-memory";
import { onAccountDeleted } from "./on-account-deleted";
import { createPersonalIncomePort } from "./personal-income-port";

// Intent 261206, U2 (F2–F5; BR1.1–BR2.6, AC1.3.1–AC1.3.5, AC7.2.1): the month adjustments and the
// one-off incomes of PersonalIncomePortV1 over the in-memory repository, as the person of the
// transaction.

const ANA = "1d6e1c55-9b7a-4a4e-8d2f-3c4b5a6d7e8f";
const BETO = "2e7f2d66-ac8b-4b5f-9e30-4d5c6b7e8f90";
const NOW = "2026-12-10T15:00:00.000Z";
const KEY = "5f0e8d1c-2b3a-4c5d-8e9f-0a1b2c3d4e5f";

async function world() {
  const store = createInMemoryStore();
  store.now = () => new Date(NOW);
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
  const create = async (personId: string, name: string, cents: number, start = "2026-09") => {
    const created = await portOf(personId).createSource({
      name,
      defaultCents: cents,
      startMonth: start,
    });
    if (!created.ok) throw new Error("arrange");
    return created.value.sourceId;
  };
  const salary = await create(ANA, "Salário", 500_000);
  const rent = await create(ANA, "Aluguel", 80_000);
  return { store, portOf, salary, rent, create };
}

describe("saveMonthIncome (F2, BR1.3, BR1.8, BR1.9; AC1.3.1)", () => {
  it("adjusts December only; January of the next year and November keep the default", async () => {
    const { store, portOf, salary, rent } = await world();
    expect(
      await portOf(ANA).saveMonthIncome("2026-12", [
        { sourceId: salary, amountCents: 420_000 },
        { sourceId: rent, amountCents: 0 },
      ]),
    ).toEqual({ ok: true, value: undefined });
    const december = await portOf(ANA).getMonthIncome("2026-12");
    expect(december).toMatchObject({
      ok: true,
      value: {
        sources: [
          {
            sourceId: salary,
            defaultCents: 500_000,
            adjustedCents: 420_000,
            effectiveCents: 420_000,
          },
          { sourceId: rent, defaultCents: 80_000, adjustedCents: 0, effectiveCents: 0 },
        ],
        splitIncomeCents: 420_000,
        totalIncomeCents: 420_000,
      },
    });
    const november = await portOf(ANA).getMonthIncome("2026-11");
    expect(november.ok && november.value.splitIncomeCents).toBe(580_000);
    expect(store.incomeAdjustments).toHaveLength(2);
  });

  it("adjusting again replaces; an amount equal to the default goes back to it (BR1.3, BR1.9)", async () => {
    const { store, portOf, salary } = await world();
    await portOf(ANA).saveMonthIncome("2026-12", [{ sourceId: salary, amountCents: 1 }]);
    await portOf(ANA).saveMonthIncome("2026-12", [{ sourceId: salary, amountCents: 2 }]);
    expect(store.incomeAdjustments).toEqual([
      { sourceId: salary, month: "2026-12", amountCents: 2 },
    ]);
    await portOf(ANA).saveMonthIncome("2026-12", [{ sourceId: salary, amountCents: 500_000 }]);
    expect(store.incomeAdjustments).toEqual([]);
  });

  it("an invalid line writes nothing and names its line (BR1.8)", async () => {
    const { store, portOf, salary, rent } = await world();
    const result = await portOf(ANA).saveMonthIncome("2026-12", [
      { sourceId: salary, amountCents: 1 },
      { sourceId: rent, amountCents: 1_000_000_000 },
    ]);
    expect(result).toMatchObject({
      ok: false,
      error: { code: "VALIDATION", reason: "adjustment.amount", fields: [{ field: "lines.1" }] },
    });
    // A future month on the first line, after a valid one: nothing written either.
    const future = await portOf(ANA).saveMonthIncome("2027-01", [
      { sourceId: salary, amountCents: 1 },
    ]);
    expect(future).toMatchObject({ ok: false, error: { fields: [{ field: "lines.0" }] } });
    expect(store.incomeAdjustments).toEqual([]);
  });

  it("another person's source is NOT_FOUND with its line, writing nothing (BR4.1)", async () => {
    const { store, portOf, salary, create } = await world();
    const betoSource = await create(BETO, "Salário", 300_000);
    for (const sourceId of [betoSource, "not-a-uuid"]) {
      const result = await portOf(ANA).saveMonthIncome("2026-12", [
        { sourceId: salary, amountCents: 1 },
        { sourceId, amountCents: 1 },
      ]);
      expect(result).toMatchObject({
        ok: false,
        error: { code: "NOT_FOUND", fields: [{ field: "lines.1" }] },
      });
    }
    expect(store.incomeAdjustments).toEqual([]);
  });

  it("no line is a success that writes nothing; a missing profile fails", async () => {
    const { store, portOf, salary } = await world();
    expect(await portOf(ANA).saveMonthIncome("2026-12", [])).toEqual({
      ok: true,
      value: undefined,
    });
    store.profiles = store.profiles.filter((p) => p.personId !== ANA);
    await expect(
      portOf(ANA).saveMonthIncome("2026-12", [{ sourceId: salary, amountCents: 1 }]),
    ).rejects.toMatchObject({ code: "42501" });
  });
});

describe("adjustMonth and clearAdjustment (F2, BR1.2, BR1.4; AC1.3.2, AC1.3.3)", () => {
  it("adjusts to zero, then goes back to the default; clearing again succeeds", async () => {
    const { store, portOf, salary } = await world();
    expect(await portOf(ANA).adjustMonth(salary, "2026-11", 0)).toEqual({
      ok: true,
      value: undefined,
    });
    expect(store.incomeAdjustments).toEqual([
      { sourceId: salary, month: "2026-11", amountCents: 0 },
    ]);
    expect(await portOf(ANA).clearAdjustment(salary, "2026-11")).toMatchObject({ ok: true });
    expect(await portOf(ANA).clearAdjustment(salary, "2026-11")).toMatchObject({ ok: true });
    expect(store.incomeAdjustments).toEqual([]);
  });

  it("refuses a month before the start or in the future on the month field; the amount on its field", async () => {
    const { portOf, salary } = await world();
    for (const month of ["2026-08", "2027-01"]) {
      expect(await portOf(ANA).adjustMonth(salary, month, 1)).toEqual({
        ok: false,
        error: {
          code: "VALIDATION",
          reason: "adjustment.month",
          fields: [{ field: "month", reason: "adjustment.month" }],
        },
      });
    }
    expect(await portOf(ANA).adjustMonth(salary, "2026-12", -1)).toMatchObject({
      ok: false,
      error: { fields: [{ field: "amountCents" }] },
    });
    // Clearing applies no range (BR1.4); only a malformed month is refused.
    expect(await portOf(ANA).clearAdjustment(salary, "2026-01")).toMatchObject({ ok: true });
    expect(await portOf(ANA).clearAdjustment(salary, "2026-1")).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
  });

  it("another person's source is NOT_FOUND without a line", async () => {
    const { portOf, salary } = await world();
    expect(await portOf(BETO).adjustMonth(salary, "2026-12", 1)).toEqual({
      ok: false,
      error: { code: "NOT_FOUND", reason: "incomeSource.not_found" },
    });
  });

  it("ending a source deletes the adjustments after the end (BR1.10)", async () => {
    const { store, portOf, salary } = await world();
    await portOf(ANA).adjustMonth(salary, "2026-10", 1);
    await portOf(ANA).adjustMonth(salary, "2026-12", 2);
    await portOf(ANA).endSource(salary, "2026-11");
    expect(store.incomeAdjustments.map((a) => a.month)).toEqual(["2026-10"]);
  });
});

describe("one-off incomes (F3, F4, BR2.1–BR2.6; AC1.3.5)", () => {
  const input = {
    receivedOn: "2026-12-05",
    amountCents: 30_000,
    description: " Bônus ",
    idempotencyKey: KEY,
  };

  it("adds once per key, enters the total and never the split income", async () => {
    const { store, portOf } = await world();
    const first = await portOf(ANA).addOneOff(input);
    const again = await portOf(ANA).addOneOff({ ...input, amountCents: 1 });
    expect(first).toMatchObject({ ok: true, value: { description: "Bônus", amountCents: 30_000 } });
    expect(again).toEqual(first);
    expect(store.incomeOneOffs).toHaveLength(1);
    const month = await portOf(ANA).getMonthIncome("2026-12");
    expect(month).toMatchObject({
      ok: true,
      value: {
        splitIncomeCents: 580_000,
        totalIncomeCents: 610_000,
        oneOffs: [{ amountCents: 30_000 }],
      },
    });
    const totals = await portOf(ANA).getMonthlyIncomeTotals("2026-11", "2026-12");
    expect(totals).toEqual({
      ok: true,
      value: [
        { month: "2026-11", totalIncomeCents: 580_000 },
        { month: "2026-12", totalIncomeCents: 610_000 },
      ],
    });
  });

  it("refuses tomorrow, a zero amount and an empty description, writing nothing", async () => {
    const { store, portOf } = await world();
    for (const change of [
      { receivedOn: "2026-12-11" },
      { amountCents: 0 },
      { description: "  " },
    ]) {
      expect(await portOf(ANA).addOneOff({ ...input, ...change })).toMatchObject({
        ok: false,
        error: { code: "VALIDATION" },
      });
    }
    expect(store.incomeOneOffs).toEqual([]);
  });

  it("removes only her own; another person's or a missing one is NOT_FOUND", async () => {
    const { store, portOf } = await world();
    const added = await portOf(ANA).addOneOff(input);
    const id = added.ok ? added.value.oneOffId : "";
    for (const target of [id, "not-a-uuid"]) {
      expect(await portOf(BETO).removeOneOff(target)).toEqual({
        ok: false,
        error: { code: "NOT_FOUND", reason: "oneOff.not_found" },
      });
    }
    expect(await portOf(ANA).removeOneOff(id)).toEqual({ ok: true, value: undefined });
    expect(await portOf(ANA).removeOneOff(id)).toMatchObject({ ok: false });
    expect(store.incomeOneOffs).toEqual([]);
  });
});

describe("AccountDeleted (BR4.3, AC7.2.1)", () => {
  it("deletes her adjustments and one-off incomes, keeping the other person's", async () => {
    const { store, portOf, salary, create } = await world();
    const betoSource = await create(BETO, "Salário", 300_000);
    await portOf(ANA).adjustMonth(salary, "2026-12", 1);
    await portOf(BETO).adjustMonth(betoSource, "2026-12", 1);
    await portOf(ANA).addOneOff({
      receivedOn: "2026-12-01",
      amountCents: 1,
      description: "x",
      idempotencyKey: KEY,
    });
    await portOf(BETO).addOneOff({
      receivedOn: "2026-12-01",
      amountCents: 1,
      description: "y",
      idempotencyKey: KEY,
    });
    await onAccountDeleted(createEvent("AccountDeleted", { personId: ANA }), {
      sources: inMemoryIncomeSources(store, ANA, { accountDeleting: () => true }),
    });
    expect(store.incomeAdjustments.map((a) => a.sourceId)).toEqual([betoSource]);
    expect(store.incomeOneOffs.map((o) => o.personId)).toEqual([BETO]);
  });
});
