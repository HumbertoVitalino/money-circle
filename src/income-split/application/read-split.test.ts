import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { recordTransaction } from "@/ledger/application/record-transaction";
import {
  ANA,
  BETO,
  CAIO,
  createSplitWorld,
  DAVI,
  type SplitWorld,
} from "@/testing/income-split-harness";
import { chooseVisibility, giveConsent } from "./manage-income";
import { affectedSplits, loadSplitMonth } from "./read-split";

// Intent 261206, U1 (F7; BR2.1–BR2.5, AC1.2.1–AC1.2.4): the Divisão of a month with the
// members' profile incomes, over the in-memory stand-in of app.month_split.

/** The person's profile income from `startMonth`, her consent and, when asked, "o valor". */
async function ready(
  w: SplitWorld,
  personId: string,
  startMonth: string,
  amountCents: number,
  visibility?: "amount",
) {
  w.addSource(personId, { startMonth, amountCents });
  await giveConsent({ organizerId: w.casa }, w.splitDeps(personId));
  if (visibility)
    await chooseVisibility({ organizerId: w.casa, visibility }, w.splitDeps(personId));
}

async function expense(
  w: SplitWorld,
  amountCents: number,
  occurredOn: string,
  ownership?: "split" | "author",
) {
  const recorded = await recordTransaction(
    {
      organizerId: w.casa,
      amountCents,
      categoryId: w.category(w.casa, "Moradia"),
      idempotencyKey: randomUUID(),
      occurredOn,
      ...(ownership ? { ownership: { ownership, ownerMembershipId: null } } : {}),
    },
    w.depsFor(ANA).deps,
  );
  if (!recorded.ok) throw new Error(`setup failed: ${recorded.error.reason}`);
}

describe("loadSplitMonth: who sees the Divisão (BR20.1, FR6.8)", () => {
  it("answers NOT_FOUND to a non-member and FORBIDDEN in Pessoal and with 1 member", async () => {
    const w = await createSplitWorld();
    expect(
      await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(BETO)),
    ).toMatchObject({ error: { code: "NOT_FOUND" } });
    expect(
      await loadSplitMonth({ organizerId: w.pessoal, month: "2026-11" }, w.splitDeps(ANA)),
    ).toMatchObject({ error: { code: "FORBIDDEN", reason: "split.unavailable" } });
    expect(
      await loadSplitMonth({ organizerId: w.solo, month: "2026-11" }, w.splitDeps(BETO)),
    ).toMatchObject({ error: { code: "FORBIDDEN", reason: "split.unavailable" } });
  });

  it("refuses a malformed or future month", async () => {
    const w = await createSplitWorld();
    expect(
      await loadSplitMonth({ organizerId: w.casa, month: "2026-13" }, w.splitDeps(ANA)),
    ).toMatchObject({ error: { reason: "month.invalid" } });
    expect(
      await loadSplitMonth({ organizerId: w.casa, month: "2026-12" }, w.splitDeps(ANA)),
    ).toMatchObject({ error: { reason: "income.futureMonth" } });
  });
});

describe("loadSplitMonth: the states of the month (BR2.3)", () => {
  it("waiting: says in text who misses the income or the consent, and shows no share (AC1.2.2, AC1.2.3)", async () => {
    const w = await createSplitWorld();
    await ready(w, ANA, "2026-11", 600_000);
    w.addSource(CAIO, { startMonth: "2026-11", amountCents: 400_000 });
    await expense(w, 10_000, "2026-11-05");
    const view = await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(CAIO));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.value).toMatchObject({
      status: "missing",
      missingText: "Falta o consentimento de Caio.",
      keepRecordingText: "Os gastos continuam sendo registrados.",
      frozenText: null,
      activeMemberCount: 2,
    });
    expect(
      view.value.members.map((m) => [m.label, m.ready, m.missingReason, m.shareCents]),
    ).toEqual([
      ["Ana", true, null, null],
      ["Caio", false, "no-consent", null],
    ]);
    expect(view.value.me).toMatchObject({
      incomeCents: 400_000,
      hasConsent: false,
      deductionWarning: true,
      noIncomeText: null,
    });
  });

  it("waiting for an income: the member without a source in force sees the profile hint (F6)", async () => {
    const w = await createSplitWorld();
    await ready(w, ANA, "2026-11", 600_000);
    await giveConsent({ organizerId: w.casa }, w.splitDeps(CAIO));
    const view = await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(CAIO));
    expect(view.ok && view.value).toMatchObject({
      status: "missing",
      missingText: "Falta a renda de Caio em novembro.",
      me: { incomeCents: 0, noIncomeText: "Você ainda não tem renda no perfil para novembro" },
    });
  });

  it("complete: 60% / R$ 1.920,00 and 40% / R$ 1.280,00, never the hidden income (AC1.2.1, AC1.2.4)", async () => {
    const w = await createSplitWorld();
    await ready(w, ANA, "2026-10", 600_000);
    await ready(w, CAIO, "2026-11", 400_000, "amount");
    await expense(w, 320_000, "2026-11-05");
    await expense(w, 99_000, "2026-11-06", "author");
    const view = await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(CAIO));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.value).toMatchObject({
      status: "complete",
      splitTotalCents: 320_000,
      missingText: null,
      keepRecordingText: null,
    });
    expect(
      view.value.members.map((m) => [
        m.label,
        m.incomeCents,
        m.proportionBasisPoints,
        m.shareCents,
      ]),
    ).toEqual([
      ["Ana", null, 6_000, 192_000],
      ["Caio", 400_000, 4_000, 128_000],
    ]);
    expect(JSON.stringify(view.value)).not.toMatch(/\b600000\b/);
    // Ana sees Caio's income, because he chose to show it, and her own.
    const ana = await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(ANA));
    expect(ana.ok && ana.value.members.map((m) => m.incomeCents)).toEqual([600_000, 400_000]);
  });

  it("no-split: proportions and no share when nothing is split", async () => {
    const w = await createSplitWorld("2026-12-10T15:00:00.000Z");
    await ready(w, ANA, "2026-10", 300_000);
    await ready(w, CAIO, "2026-10", 300_000);
    const view = await loadSplitMonth({ organizerId: w.casa, month: "2026-10" }, w.splitDeps(ANA));
    expect(view.ok && view.value.status).toBe("no-split");
    expect(view.ok && view.value.members.map((m) => m.shareCents)).toEqual([null, null]);
    expect(view.ok && view.value.members.map((m) => m.proportionBasisPoints)).toEqual([
      5_000, 5_000,
    ]);
  });

  it("frozen: the stored shares, the ex-member without a name and why it no longer changes (BR2.6)", async () => {
    const w = await createSplitWorld("2026-11-20T15:00:00.000Z", { withDavi: true });
    for (const person of [ANA, CAIO, DAVI]) await ready(w, person, "2026-10", 300_000);
    await expense(w, 30_001, "2026-10-05");
    const caio = w.endMembership(w.casa, CAIO);
    await w.splitDeps(ANA).split.freezeOnExit(caio, "left");

    const view = await loadSplitMonth({ organizerId: w.casa, month: "2026-10" }, w.splitDeps(DAVI));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.value).toMatchObject({
      status: "frozen",
      splitTotalCents: 30_001,
      frozenText: "Divisão guardada quando um membro saiu",
      me: { frozenReason: "Esta divisão foi guardada quando um membro saiu e não muda mais" },
    });
    expect(view.value.members.map((m) => m.label).sort()).toEqual(["Ana", "Davi", "ex-membro"]);
    expect(view.value.members.reduce((sum, m) => sum + (m.shareCents ?? 0), 0)).toBe(30_001);
    // A change of the profile income does not change a frozen month.
    w.addSource(DAVI, { startMonth: "2026-10", amountCents: 900_000, name: "Bico" });
    const again = await loadSplitMonth(
      { organizerId: w.casa, month: "2026-10" },
      w.splitDeps(DAVI),
    );
    expect(again.ok && again.value.members).toEqual(view.value.members);
    // The open month uses today's members only.
    const open = await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(DAVI));
    expect(open.ok && open.value.members.map((m) => m.label)).toEqual(["Ana", "Davi"]);
  });
});

// Intent 261206, U2 (BR3.1, BR3.5, BR3.6; AC1.3.6): the adjustments in the Divisão of an open
// month, the readiness at income zero and the splits R4 names before saving.
describe("loadSplitMonth with the adjustments of U2 (BR3.1, BR3.6)", () => {
  it("an adjustment recalculates the open month; a member at zero gets 0% and no hint", async () => {
    const w = await createSplitWorld();
    await ready(w, ANA, "2026-10", 600_000);
    await ready(w, CAIO, "2026-10", 400_000);
    await expense(w, 320_000, "2026-11-05");
    const caioSource = w.store.incomeSources.find((s) => s.personId === CAIO)!.sourceId;
    w.store.incomeAdjustments.push({ sourceId: caioSource, month: "2026-11", amountCents: 0 });

    const view = await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(CAIO));
    expect(view.ok && view.value).toMatchObject({
      status: "complete",
      me: { incomeCents: 0, noIncomeText: null },
    });
    expect(
      view.ok &&
        view.value.members.map((m) => [m.label, m.ready, m.proportionBasisPoints, m.shareCents]),
    ).toEqual([
      ["Ana", true, 10_000, 320_000],
      ["Caio", true, 0, 0],
    ]);
  });

  it("everyone at zero: waiting for the income of everyone", async () => {
    const w = await createSplitWorld();
    await ready(w, ANA, "2026-10", 600_000);
    await ready(w, CAIO, "2026-10", 400_000);
    await expense(w, 1_000, "2026-11-05");
    for (const source of w.store.incomeSources) {
      w.store.incomeAdjustments.push({
        sourceId: source.sourceId,
        month: "2026-11",
        amountCents: 0,
      });
    }
    const view = await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(ANA));
    expect(view.ok && view.value).toMatchObject({
      status: "missing",
      missingText: "Falta a renda de Ana em novembro e a renda de Caio em novembro.",
    });
    expect(view.ok && view.value.members.every((m) => m.shareCents === null)).toBe(true);
  });
});

describe("affectedSplits (BR3.5)", () => {
  it("names the shared organizers with her consent and whether the month is frozen there", async () => {
    const w = await createSplitWorld("2026-11-20T15:00:00.000Z", { withDavi: true });
    for (const person of [ANA, CAIO, DAVI]) await ready(w, person, "2026-10", 300_000);
    await expense(w, 30_000, "2026-10-05");
    const caio = w.endMembership(w.casa, CAIO);
    await w.splitDeps(ANA).split.freezeOnExit(caio, "left");

    expect(await affectedSplits("2026-10", w.splitDeps(ANA))).toEqual({
      ok: true,
      value: [{ organizerId: w.casa, organizerName: "Casa", frozen: true }],
    });
    expect(await affectedSplits("2026-11", w.splitDeps(ANA))).toEqual({
      ok: true,
      value: [{ organizerId: w.casa, organizerName: "Casa", frozen: false }],
    });
    // Caio left: his income changes nothing there; Beto never consented anywhere.
    expect(await affectedSplits("2026-11", w.splitDeps(CAIO))).toEqual({ ok: true, value: [] });
    expect(await affectedSplits("2026-11", w.splitDeps(BETO))).toEqual({ ok: true, value: [] });
  });

  it("refuses a malformed month, one before 2000-01 and a future one", async () => {
    const w = await createSplitWorld();
    for (const month of ["2026-13", "1999-12", null]) {
      expect(await affectedSplits(month, w.splitDeps(ANA))).toMatchObject({
        ok: false,
        error: { reason: "month.invalid" },
      });
    }
    expect(await affectedSplits("2026-12", w.splitDeps(ANA))).toMatchObject({
      ok: false,
      error: { reason: "income.futureMonth" },
    });
  });
});
