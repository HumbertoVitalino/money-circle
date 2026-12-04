import { describe, expect, it, vi } from "vitest";
import { ANA, BETO, CAIO, createSplitWorld, DAVI } from "@/testing/income-split-harness";
import { chooseVisibility, saveIncome, withdrawConsent } from "./manage-income";

describe("saveIncome (F1, BR20.3, BR20.6, NFR7.15, NFR9.27)", () => {
  it("asks the consent on the first income, then records it with the chosen visibility", async () => {
    const w = await createSplitWorld();
    const input = { organizerId: w.casa, month: "2026-11", amountCents: 600_000 };
    expect(await saveIncome(input, w.splitDeps(ANA))).toMatchObject({
      error: { code: "VALIDATION", reason: "income.consentRequired" },
    });
    expect(w.store.incomes).toHaveLength(0);
    expect(
      await saveIncome({ ...input, acceptConsent: true, visibility: "amount" }, w.splitDeps(ANA)),
    ).toEqual({
      ok: true,
      value: { month: "2026-11", amountCents: 600_000, visibility: "amount" },
    });
    expect(w.store.incomeSettings).toMatchObject([{ visibility: "amount", organizerId: w.casa }]);
    // The next income asks nothing more and keeps the visibility.
    expect(
      await saveIncome({ ...input, month: "2026-10", amountCents: 550_000 }, w.splitDeps(ANA)),
    ).toMatchObject({ ok: true, value: { visibility: "amount" } });
  });

  it("saving the same month twice keeps one income, the last amount and the first report", async () => {
    const w = await createSplitWorld();
    const input = { organizerId: w.casa, month: "2026-11", acceptConsent: true };
    await saveIncome({ ...input, amountCents: 600_000 }, w.splitDeps(ANA));
    const first = w.store.incomes[0]!.reportedAt;
    await saveIncome(
      { ...input, amountCents: 650_000, visibility: "proportion" },
      w.splitDeps(ANA),
    );
    expect(w.store.incomes).toHaveLength(1);
    expect(w.store.incomes[0]).toMatchObject({ amountCents: 650_000, reportedAt: first });
  });

  it.each([
    [{ amountCents: 0 }, "income.zero"],
    [{ amountCents: 12.5 }, "income.invalid"],
    [{ month: "2026-12" }, "income.futureMonth"],
    [{ month: "11/2026" }, "month.invalid"],
    [{ visibility: "everyone" }, "income.visibility"],
  ])("refuses %o with %s, writing nothing", async (change, reason) => {
    const w = await createSplitWorld();
    const result = await saveIncome(
      { organizerId: w.casa, month: "2026-11", amountCents: 1_000, acceptConsent: true, ...change },
      w.splitDeps(ANA),
    );
    expect(result).toMatchObject({ error: { code: "VALIDATION", reason } });
    expect(w.store.incomes).toHaveLength(0);
  });

  it("does not change a frozen month (BR20.11)", async () => {
    const w = await createSplitWorld("2026-11-20T15:00:00.000Z", { withDavi: true });
    for (const person of [ANA, CAIO, DAVI]) {
      await saveIncome(
        { organizerId: w.casa, month: "2026-10", amountCents: 300_000, acceptConsent: true },
        w.splitDeps(person),
      );
    }
    const caio = w.endMembership(w.casa, CAIO);
    await w.splitDeps(ANA).split.freezeOnExit(caio, "left");
    expect(
      await saveIncome({ organizerId: w.casa, month: "2026-10", amountCents: 1 }, w.splitDeps(ANA)),
    ).toMatchObject({ error: { code: "VALIDATION", reason: "income.frozen" } });
  });

  it("answers NOT_FOUND to a non-member and FORBIDDEN in Pessoal and with 1 member", async () => {
    const w = await createSplitWorld();
    const input = { month: "2026-11", amountCents: 1_000, acceptConsent: true };
    expect(await saveIncome({ ...input, organizerId: w.casa }, w.splitDeps(BETO))).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(await saveIncome({ ...input, organizerId: w.pessoal }, w.splitDeps(ANA))).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(await saveIncome({ ...input, organizerId: w.solo }, w.splitDeps(BETO))).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
  });
});

describe("chooseVisibility (BR20.5)", () => {
  it("changes the visibility only after the consent", async () => {
    const w = await createSplitWorld();
    expect(
      await chooseVisibility({ organizerId: w.casa, visibility: "amount" }, w.splitDeps(CAIO)),
    ).toMatchObject({ error: { reason: "income.consentRequired" } });
    await saveIncome(
      { organizerId: w.casa, month: "2026-11", amountCents: 1_000, acceptConsent: true },
      w.splitDeps(CAIO),
    );
    expect(
      await chooseVisibility({ organizerId: w.casa, visibility: "amount" }, w.splitDeps(CAIO)),
    ).toEqual({ ok: true, value: { visibility: "amount" } });
    expect(
      await chooseVisibility({ organizerId: w.casa, visibility: "all" }, w.splitDeps(CAIO)),
    ).toMatchObject({ error: { reason: "income.visibility" } });
    expect(
      await chooseVisibility({ organizerId: w.pessoal, visibility: "amount" }, w.splitDeps(ANA)),
    ).toMatchObject({ error: { code: "FORBIDDEN" } });
  });
});

describe("withdrawConsent (F6, BR20.6, NFR7.15)", () => {
  it("freezes the closed months, deletes the caller's incomes and preference and reports the count", async () => {
    const w = await createSplitWorld();
    for (const [person, amount] of [
      [ANA, 700_000],
      [CAIO, 300_000],
    ] as const) {
      await saveIncome(
        { organizerId: w.casa, month: "2026-10", amountCents: amount, acceptConsent: true },
        w.splitDeps(person),
      );
    }
    await saveIncome(
      { organizerId: w.casa, month: "2026-11", amountCents: 300_000 },
      w.splitDeps(CAIO),
    );
    const onFrozen = vi.fn();

    expect(await withdrawConsent({ organizerId: w.casa }, w.splitDeps(CAIO, onFrozen))).toEqual({
      ok: true,
      value: { frozenMonths: 1 },
    });
    expect(onFrozen).toHaveBeenCalledWith(1);
    expect(w.store.snapshots).toMatchObject([{ month: "2026-10", reason: "consent-withdrawn" }]);
    expect(w.store.incomes.map((i) => i.amountCents)).toEqual([700_000]);
    expect(w.store.incomeSettings).toHaveLength(1);
  });

  it("answers NOT_FOUND to a non-member and FORBIDDEN in Pessoal", async () => {
    const w = await createSplitWorld();
    expect(await withdrawConsent({ organizerId: w.casa }, w.splitDeps(BETO))).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(await withdrawConsent({ organizerId: w.pessoal }, w.splitDeps(ANA))).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
  });
});
