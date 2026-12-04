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
import { saveIncome } from "./manage-income";
import { loadPendingIncome, loadSplitMonth } from "./read-split";

async function report(
  w: SplitWorld,
  personId: string,
  month: string,
  amountCents: number,
  visibility?: "proportion" | "amount",
) {
  const saved = await saveIncome(
    {
      organizerId: w.casa,
      month,
      amountCents,
      acceptConsent: true,
      ...(visibility ? { visibility } : {}),
    },
    w.splitDeps(personId),
  );
  if (!saved.ok) throw new Error(`setup failed: ${saved.error.reason}`);
}

async function expense(
  w: SplitWorld,
  amountCents: number,
  occurredOn: string,
  splitMode?: "split" | "individual",
) {
  const recorded = await recordTransaction(
    {
      organizerId: w.casa,
      amountCents,
      categoryId: w.category(w.casa, "Moradia"),
      idempotencyKey: randomUUID(),
      occurredOn,
      ...(splitMode ? { splitMode } : {}),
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
    ).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
    expect(
      await loadSplitMonth({ organizerId: w.pessoal, month: "2026-11" }, w.splitDeps(ANA)),
    ).toMatchObject({
      error: { code: "FORBIDDEN", reason: "split.unavailable" },
    });
    expect(
      await loadSplitMonth({ organizerId: w.solo, month: "2026-11" }, w.splitDeps(BETO)),
    ).toMatchObject({
      error: { code: "FORBIDDEN", reason: "split.unavailable" },
    });
  });

  it("refuses a malformed or future month", async () => {
    const w = await createSplitWorld();
    expect(
      await loadSplitMonth({ organizerId: w.casa, month: "2026-13" }, w.splitDeps(ANA)),
    ).toMatchObject({
      error: { reason: "month.invalid" },
    });
    expect(
      await loadSplitMonth({ organizerId: w.casa, month: "2026-12" }, w.splitDeps(ANA)),
    ).toMatchObject({
      error: { reason: "income.futureMonth" },
    });
  });
});

describe("loadSplitMonth: the states of the month (BR20.10)", () => {
  it("missing: says who is missing and shows no share; suggests the previous month (AC5.5.1, AC5.2.1)", async () => {
    const w = await createSplitWorld();
    await report(w, ANA, "2026-11", 600_000);
    await report(w, CAIO, "2026-10", 400_000);
    const view = await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(CAIO));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.value).toMatchObject({
      status: "missing",
      missingText: "Falta a renda de novembro de Caio",
      frozenText: null,
      activeMemberCount: 2,
    });
    expect(view.value.members.map((m) => [m.label, m.reported, m.shareCents])).toEqual([
      ["Ana", true, null],
      ["Caio", false, null],
    ]);
    // Caio reported October: November opens with it, to confirm or change (BR20.4).
    expect(view.value.me).toMatchObject({
      incomeCents: null,
      suggestedCents: 400_000,
      suggested: true,
      hasConsent: true,
      deductionWarning: true,
      changeWarning: null,
    });
    const ana = await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(ANA));
    expect(ana.ok && ana.value.me).toMatchObject({
      incomeCents: 600_000,
      suggestedCents: 600_000,
      suggested: false,
    });
  });

  it("complete: 60% / R$ 1.920,00 and 40% / R$ 1.280,00 without the hidden income (AC5.4.1, AC5.1.2)", async () => {
    const w = await createSplitWorld();
    await report(w, ANA, "2026-11", 600_000);
    await report(w, CAIO, "2026-11", 400_000, "amount");
    await expense(w, 320_000, "2026-11-05");
    await expense(w, 99_000, "2026-11-06", "individual");
    const view = await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(CAIO));
    expect(view.ok).toBe(true);
    if (!view.ok) return;
    expect(view.value.status).toBe("complete");
    expect(view.value.splitTotalCents).toBe(320_000);
    expect(
      view.value.members.map((m) => [
        m.label,
        m.amountCents,
        m.proportionBasisPoints,
        m.shareCents,
      ]),
    ).toEqual([
      ["Ana", null, 6_000, 192_000],
      ["Caio", 400_000, 4_000, 128_000],
    ]);
    expect(JSON.stringify(view.value)).not.toContain("600000");
    // Ana sees Caio's income, because he chose to show it, and her own.
    const ana = await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(ANA));
    expect(ana.ok && ana.value.members.map((m) => m.amountCents)).toEqual([600_000, 400_000]);
  });

  it("no-split: proportions and no share when nothing is split; the past month warns before a change", async () => {
    const w = await createSplitWorld("2026-12-10T15:00:00.000Z");
    await report(w, ANA, "2026-10", 300_000);
    await report(w, CAIO, "2026-10", 300_000);
    const view = await loadSplitMonth({ organizerId: w.casa, month: "2026-10" }, w.splitDeps(ANA));
    expect(view.ok && view.value).toMatchObject({
      status: "no-split",
      me: { changeWarning: "As cotas de outubro vão mudar", suggested: false },
    });
    expect(view.ok && view.value.members.map((m) => m.shareCents)).toEqual([null, null]);
    expect(view.ok && view.value.members.map((m) => m.proportionBasisPoints)).toEqual([
      5_000, 5_000,
    ]);
  });

  it("frozen: the stored shares, the ex-member without a name and why it no longer changes (BR20.9, BR20.11)", async () => {
    const w = await createSplitWorld("2026-11-20T15:00:00.000Z", { withDavi: true });
    for (const person of [ANA, CAIO, DAVI]) await report(w, person, "2026-10", 300_000);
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
    // The open month uses today's members only (Q2).
    const open = await loadSplitMonth({ organizerId: w.casa, month: "2026-11" }, w.splitDeps(DAVI));
    expect(open.ok && open.value.members.map((m) => m.label)).toEqual(["Ana", "Davi"]);
  });
});

describe("loadPendingIncome (F4, BR20.10, AC5.2.2)", () => {
  it("tells every member who has not reported the current month", async () => {
    const w = await createSplitWorld();
    await report(w, ANA, "2026-11", 600_000);
    expect(await loadPendingIncome({ organizerId: w.casa }, w.splitDeps(ANA))).toEqual({
      ok: true,
      value: "Caio ainda não informou a renda de novembro",
    });
    await report(w, CAIO, "2026-11", 400_000);
    expect(await loadPendingIncome({ organizerId: w.casa }, w.splitDeps(CAIO))).toEqual({
      ok: true,
      value: null,
    });
  });

  it("shows nothing in Pessoal or with 1 member, and NOT_FOUND to a non-member", async () => {
    const w = await createSplitWorld();
    expect(await loadPendingIncome({ organizerId: w.pessoal }, w.splitDeps(ANA))).toEqual({
      ok: true,
      value: null,
    });
    expect(await loadPendingIncome({ organizerId: w.solo }, w.splitDeps(BETO))).toEqual({
      ok: true,
      value: null,
    });
    expect(await loadPendingIncome({ organizerId: w.casa }, w.splitDeps(BETO))).toMatchObject({
      error: { code: "NOT_FOUND" },
    });
  });
});
