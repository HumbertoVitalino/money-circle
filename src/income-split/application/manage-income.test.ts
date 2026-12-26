import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { recordTransaction } from "@/ledger/application/record-transaction";
import { ANA, BETO, CAIO, createSplitWorld, type SplitWorld } from "@/testing/income-split-harness";
import { chooseVisibility, giveConsent, withdrawConsent } from "./manage-income";

// Intent 261206, U1 (F6, F8, F9; BR3.1–BR3.3): the consent to use the profile income, who sees
// it and stopping to use it, over the in-memory stand-ins.

async function splitExpense(w: SplitWorld, amountCents: number, occurredOn: string) {
  const recorded = await recordTransaction(
    {
      organizerId: w.casa,
      amountCents,
      categoryId: w.category(w.casa, "Moradia"),
      idempotencyKey: randomUUID(),
      occurredOn,
    },
    w.depsFor(ANA).deps,
  );
  if (!recorded.ok) throw new Error(`setup failed: ${recorded.error.reason}`);
}

describe("giveConsent (F6, BR3.1)", () => {
  it("records the consent with 'proportion' and the server's time, once", async () => {
    const w = await createSplitWorld();
    expect(await giveConsent({ organizerId: w.casa }, w.splitDeps(CAIO))).toEqual({
      ok: true,
      value: { created: true },
    });
    expect(await giveConsent({ organizerId: w.casa }, w.splitDeps(CAIO))).toEqual({
      ok: true,
      value: { created: false },
    });
    expect(w.store.incomeSettings).toMatchObject([
      { organizerId: w.casa, membershipId: w.membershipOf(w.casa, CAIO), visibility: "proportion" },
    ]);
    expect(w.store.incomeSettings[0]!.consentAcceptedAt).toBeInstanceOf(Date);
  });

  it("answers NOT_FOUND to a non-member and FORBIDDEN in Pessoal and with 1 member", async () => {
    const w = await createSplitWorld();
    expect(await giveConsent({ organizerId: w.casa }, w.splitDeps(BETO))).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(await giveConsent({ organizerId: w.pessoal }, w.splitDeps(ANA))).toMatchObject({
      error: { code: "FORBIDDEN", reason: "split.unavailable" },
    });
    expect(await giveConsent({ organizerId: w.solo }, w.splitDeps(BETO))).toMatchObject({
      error: { code: "FORBIDDEN" },
    });
    expect(w.store.incomeSettings).toHaveLength(0);
  });
});

describe("chooseVisibility (F8, BR3.2)", () => {
  it("changes the visibility only after the consent, only of the caller", async () => {
    const w = await createSplitWorld();
    expect(
      await chooseVisibility({ organizerId: w.casa, visibility: "amount" }, w.splitDeps(CAIO)),
    ).toMatchObject({ error: { code: "VALIDATION", reason: "income.consentRequired" } });
    await giveConsent({ organizerId: w.casa }, w.splitDeps(CAIO));
    await giveConsent({ organizerId: w.casa }, w.splitDeps(ANA));
    expect(
      await chooseVisibility({ organizerId: w.casa, visibility: "amount" }, w.splitDeps(CAIO)),
    ).toEqual({ ok: true, value: { visibility: "amount" } });
    expect(w.store.incomeSettings.map((s) => [s.membershipId, s.visibility]).sort()).toEqual(
      [
        [w.membershipOf(w.casa, ANA), "proportion"],
        [w.membershipOf(w.casa, CAIO), "amount"],
      ].sort(),
    );
    expect(
      await chooseVisibility({ organizerId: w.casa, visibility: "all" }, w.splitDeps(CAIO)),
    ).toMatchObject({ error: { reason: "income.visibility" } });
    expect(
      await chooseVisibility({ organizerId: w.pessoal, visibility: "amount" }, w.splitDeps(ANA)),
    ).toMatchObject({ error: { code: "FORBIDDEN" } });
  });
});

describe("withdrawConsent (F9, BR3.3, BR2.7)", () => {
  it("freezes the ready months, deletes the caller's consent, keeps her profile income", async () => {
    const w = await createSplitWorld();
    w.addSource(ANA, { startMonth: "2026-10", amountCents: 700_000 });
    w.addSource(CAIO, { startMonth: "2026-10", amountCents: 300_000 });
    for (const person of [ANA, CAIO])
      await giveConsent({ organizerId: w.casa }, w.splitDeps(person));
    await splitExpense(w, 10_000, "2026-10-05");
    await splitExpense(w, 20_000, "2026-11-05");
    const onFrozen = vi.fn();

    expect(await withdrawConsent({ organizerId: w.casa }, w.splitDeps(CAIO, onFrozen))).toEqual({
      ok: true,
      value: { frozenMonths: 2 },
    });
    expect(onFrozen).toHaveBeenCalledWith(2);
    expect(w.store.snapshots.map((s) => [s.month, s.reason])).toEqual([
      ["2026-10", "consent-withdrawn"],
      ["2026-11", "consent-withdrawn"],
    ]);
    expect(w.store.snapshots[0]!.shares.map((s) => s.proportionBasisPoints)).toEqual([
      7_000, 3_000,
    ]);
    expect(w.store.incomeSettings.map((s) => s.membershipId)).toEqual([
      w.membershipOf(w.casa, ANA),
    ]);
    expect(w.store.incomeSources).toHaveLength(2);
  });

  it("freezes nothing while someone is missing, and still deletes the consent", async () => {
    const w = await createSplitWorld();
    w.addSource(CAIO, { startMonth: "2026-10", amountCents: 300_000 });
    for (const person of [ANA, CAIO])
      await giveConsent({ organizerId: w.casa }, w.splitDeps(person));
    await splitExpense(w, 10_000, "2026-10-05");
    expect(await withdrawConsent({ organizerId: w.casa }, w.splitDeps(CAIO))).toEqual({
      ok: true,
      value: { frozenMonths: 0 },
    });
    expect(w.store.snapshots).toEqual([]);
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
