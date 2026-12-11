import { describe, expect, it } from "vitest";
import { inMemoryRepositories } from "@/testing/in-memory";
import { ANA, BETO, CAIO, createBalanceWorld, type BalanceWorld } from "@/testing/balance-harness";

// Intent 261206, U4: IncomeSplitPortV1 (contract 3) over the in-memory doubles of
// app.my_month_splits and app.my_left_month_splits. Today is 2026-11-20; Ana holds 75% of Casa
// when both gave the consent (R$ 3.000,00 against Caio's R$ 1.000,00).

/** Casa created in September, so its months from September are read (the creation-month limit). */
async function casaSinceSeptember(options: { caioConsents?: boolean } = {}): Promise<BalanceWorld> {
  const w = await createBalanceWorld();
  w.store.organizers.find((o) => o.id === w.casa)!.createdAt = new Date("2026-09-15T12:00:00Z");
  w.addSource(ANA, { startMonth: "2026-09", amountCents: 300_000 });
  w.addSource(CAIO, { startMonth: "2026-09", amountCents: 100_000 });
  await w.consent(ANA);
  if (options.caioConsents ?? true) await w.consent(CAIO);
  return w;
}

describe("getMyShares (contract 3; BR3.2, BR3.3)", () => {
  it("answers her share of each month of Casa, and no-split where she is alone", async () => {
    const w = await casaSinceSeptember();
    await w.expense(ANA, w.casa, {
      amountCents: 40_000,
      occurredOn: "2026-11-05",
      ownership: { ownership: "split" },
    });
    expect(await w.splitPort(ANA).getMyShares("2026-10", "2026-11")).toEqual({
      ok: true,
      value: [
        {
          organizerId: w.casa,
          month: "2026-10",
          left: false,
          status: "complete",
          proportionBasisPoints: 7_500,
          shareCents: 0,
          hasSplitExpenses: false,
        },
        {
          organizerId: w.casa,
          month: "2026-11",
          left: false,
          status: "complete",
          proportionBasisPoints: 7_500,
          shareCents: 30_000,
          hasSplitExpenses: true,
        },
      ],
    });
    expect(await w.splitPort(BETO).getMyShares("2026-11", "2026-11")).toMatchObject({
      ok: true,
      value: [{ organizerId: w.solo, month: "2026-11", left: false, status: "no-split" }],
    });
  });

  it("keeps the months of an organizer she left up to the exit month, without a share when not frozen", async () => {
    const w = await casaSinceSeptember();
    const caio = w.membershipOf(w.casa, CAIO);
    w.setNow("2026-10-20T15:00:00.000Z");
    await inMemoryRepositories(w.store, CAIO).memberships.end(caio, "left");
    w.setNow("2026-11-20T15:00:00.000Z");
    const shares = await w.splitPort(CAIO).getMyShares("2026-09", "2026-11");
    expect(shares).toEqual({
      ok: true,
      value: [
        { organizerId: w.casa, month: "2026-09", left: true, status: "left-unsettled" },
        { organizerId: w.casa, month: "2026-10", left: true, status: "left-unsettled" },
      ],
    });
    // Nothing of an income comes out (NFR2.25).
    expect(JSON.stringify(shares)).not.toMatch(/income/i);
  });

  it("refuses a malformed month, an inverted range and a range longer than 120 months", async () => {
    const w = await casaSinceSeptember();
    const port = w.splitPort(ANA);
    expect(await port.getMyShares("2026-13", "2026-11")).toMatchObject({
      error: { code: "VALIDATION", fields: [{ reason: "month.invalid" }] },
    });
    expect(await port.getMyShares("2026-11", "2026-10")).toMatchObject({
      error: { code: "VALIDATION", fields: [{ reason: "range.inverted" }] },
    });
    expect(await port.getMyShares("2016-10", "2026-11")).toMatchObject({
      error: { code: "VALIDATION", fields: [{ reason: "range.tooLong" }] },
    });
  });
});

describe("listWaitingSplits (BR6.3)", () => {
  it("keeps the months waiting for her: the current one always, a past one only with a split expense", async () => {
    const w = await casaSinceSeptember({ caioConsents: false });
    await w.expense(ANA, w.casa, {
      amountCents: 12_000,
      occurredOn: "2026-09-12",
      ownership: { ownership: "split" },
    });
    const waiting = await w.splitPort(CAIO).listWaitingSplits("2026-09", "2026-11");
    if (!waiting.ok) throw new Error(JSON.stringify(waiting.error));
    expect(waiting.value.map((s) => [s.month, s.hasSplitExpenses])).toEqual([
      ["2026-09", true],
      ["2026-11", false],
    ]);
    expect(waiting.value[0]!.missingMembers).toEqual([
      { label: "Caio", reason: "no-consent", isCaller: true },
    ]);
  });

  it("leaves out the splits that wait for someone else", async () => {
    const w = await casaSinceSeptember({ caioConsents: false });
    expect(await w.splitPort(ANA).listWaitingSplits("2026-09", "2026-11")).toEqual({
      ok: true,
      value: [],
    });
  });

  it("refuses the same ranges as getMyShares", async () => {
    const w = await casaSinceSeptember();
    expect(await w.splitPort(CAIO).listWaitingSplits("2026-11", "2026-09")).toMatchObject({
      error: { code: "VALIDATION", fields: [{ reason: "range.inverted" }] },
    });
    expect(await w.splitPort(CAIO).listWaitingSplits("x", "2026-09")).toMatchObject({
      error: { code: "VALIDATION", fields: [{ reason: "month.invalid" }] },
    });
  });
});
