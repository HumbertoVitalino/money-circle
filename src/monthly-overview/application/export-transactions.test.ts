import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { recordTransaction } from "@/ledger/application/record-transaction";
import { createBenefitsPort } from "@/benefits/application/benefits-port";
import { inMemoryBenefits, inMemoryRepositories, todayIn } from "@/testing/in-memory";
import { ANA, CAIO, createLedgerWorld, type LedgerWorld } from "@/testing/ledger-harness";
import { type ExportDeps, exportTransactions } from "./export-transactions";

// BR19.8–BR19.12, NFR3.24, NFR9.24, NFR10.12, AC6.1.1–AC6.1.3: the export over the real ports and
// the in-memory repositories, with failures injected in a window.
const HEADER = "Data;Organizador;Tipo;Categoria;Valor;Descrição;Quem registrou";

async function world() {
  const w = await createLedgerWorld("2026-11-20T15:00:00.000Z");
  const record = async (
    organizerId: string,
    category: string,
    extra: Record<string, unknown> = {},
    personId = ANA,
  ) => {
    const result = await recordTransaction(
      {
        organizerId,
        amountCents: 10_000,
        categoryId: w.category(organizerId, category),
        idempotencyKey: randomUUID(),
        ...extra,
      },
      w.depsFor(personId).deps,
    );
    if (!result.ok) throw new Error(`setup failed: ${result.error.reason}`);
  };
  return { w, record };
}

function exportDeps(w: LedgerWorld, personId = ANA): ExportDeps {
  const { organizers, ledger, categories } = w.depsFor(personId);
  return { organizers, ledger, categories, now: w.store.now };
}

function linesOf(content: string): string[] {
  expect(content.startsWith("﻿")).toBe(true);
  return content.slice(1).split("\r\n").slice(0, -1);
}

/** A transaction written straight in the store (dates far in the past, for the windows). */
async function stored(w: LedgerWorld, occurredOn: string) {
  await inMemoryRepositories(w.store, ANA).transactions.insertIdempotent({
    transactionId: randomUUID(),
    organizerId: w.pessoal,
    kind: "expense",
    amountCents: 100,
    categoryId: w.category(w.pessoal, "Mercado"),
    occurredOn,
    authorMembershipId: w.membershipOf(w.pessoal, ANA),
    idempotencyKey: randomUUID(),
  });
}

describe("exportTransactions (F5)", () => {
  it("writes every transaction of Pessoal and Casa, by date then organizer (AC6.1.1)", async () => {
    const { w, record } = await world();
    await record(w.pessoal, "Mercado", { occurredOn: "2026-11-05", description: "Feira" });
    await record(w.casa, "Moradia", { occurredOn: "2026-11-05", amountCents: 210_000 }, CAIO);
    await record(w.casa, "Mercado", { occurredOn: "2026-11-01", amountCents: 1 });
    const file = await exportTransactions(exportDeps(w));
    expect(file.ok).toBe(true);
    if (!file.ok) return;
    expect(file.value.fileName).toBe("orcabeto-lancamentos-2026-11-20.csv");
    expect(file.value.rowCount).toBe(3);
    expect(linesOf(file.value.content)).toEqual([
      HEADER,
      "01/11/2026;Casa;Saída;Mercado;-0,01;;Ana",
      "05/11/2026;Casa;Saída;Moradia;-2100,00;;Caio",
      "05/11/2026;Pessoal;Saída;Mercado;-100,00;Feira;Ana",
    ]);
  });

  it("includes future-dated rows and the recurring occurrences up to the current month (Q3, BR15.8)", async () => {
    const { w, record } = await world();
    await record(w.pessoal, "Moradia", { occurredOn: "2026-09-10", recurring: true });
    await record(w.pessoal, "Lazer", { occurredOn: "2027-03-01" });
    const file = await exportTransactions(exportDeps(w));
    expect(file.ok && linesOf(file.value.content).map((l) => l.slice(0, 10))).toEqual([
      "Data;Organ",
      "10/09/2026",
      "10/10/2026",
      "10/11/2026",
      "01/03/2027",
    ]);
  });

  it("never includes an organizer the person left, and labels a former author ex-membro (NFR3.24)", async () => {
    const { w, record } = await world();
    await record(w.casa, "Moradia", { occurredOn: "2026-11-02" }, CAIO);
    const caio = w.store.memberships.find((m) => m.organizerId === w.casa && m.personId === CAIO)!;
    caio.status = "ended";
    const caioFile = await exportTransactions(exportDeps(w, CAIO));
    expect(caioFile.ok && caioFile.value.content).not.toContain("Casa");
    const anaFile = await exportTransactions(exportDeps(w, ANA));
    expect(anaFile.ok && linesOf(anaFile.value.content)).toContain(
      "02/11/2026;Casa;Saída;Moradia;-100,00;;ex-membro",
    );
  });

  it("writes only the header without transactions, and turns a formula into text (AC6.1.3)", async () => {
    const { w, record } = await world();
    const empty = await exportTransactions(exportDeps(w));
    expect(empty).toMatchObject({ ok: true, value: { rowCount: 0 } });
    expect(empty.ok && linesOf(empty.value.content)).toEqual([HEADER]);
    await record(w.pessoal, "Mercado", { occurredOn: "2026-11-03", description: "=SOMA(1)" });
    const file = await exportTransactions(exportDeps(w));
    expect(file.ok && linesOf(file.value.content)[1]).toBe(
      "03/11/2026;Pessoal;Saída;Mercado;-100,00;'=SOMA(1);Ana",
    );
  });

  it("keeps the same columns for an expense paid with a benefit, without the mark (NFR2.51)", async () => {
    const { w, record } = await world();
    const vr = await createBenefitsPort({
      repository: inMemoryBenefits(w.store, ANA),
      today: () => todayIn(w.store),
    }).createBenefit("vr", "VR");
    if (!vr.ok) throw new Error("setup failed");
    await record(w.pessoal, "Mercado", {
      occurredOn: "2026-11-03",
      paidWithBenefitId: vr.value.benefitId,
    });
    const file = await exportTransactions(exportDeps(w));
    const lines = file.ok ? linesOf(file.value.content) : [];
    expect(lines).toEqual([HEADER, "03/11/2026;Pessoal;Saída;Mercado;-100,00;;Ana"]);
    expect(lines.join("\n")).not.toMatch(/\bVR\b|\bVA\b|[Bb]enef/);
  });

  it("reads 10 years in windows of at most 60 months, names read once (NFR10.12)", async () => {
    const { w } = await world();
    await stored(w, "2016-12-01");
    await stored(w, "2021-06-15");
    await stored(w, "2026-11-10");
    const deps = exportDeps(w);
    const listSpy = vi.spyOn(deps.ledger, "listExpensesForExport");
    const namesSpy = vi.spyOn(deps.categories, "getCategoryNames");
    const file = await exportTransactions(deps);
    expect(file).toMatchObject({ ok: true, value: { rowCount: 3 } });
    expect(listSpy.mock.calls.map(([, from, to]) => [from, to])).toEqual([
      ["2016-12", "2021-11"],
      ["2021-12", "2026-11"],
    ]);
    expect(namesSpy).toHaveBeenCalledTimes(1);
  });

  it("delivers no partial file when a window fails or the database breaks (NFR9.24)", async () => {
    const { w } = await world();
    await stored(w, "2016-12-01");
    await stored(w, "2026-11-10");
    const deps = exportDeps(w);
    const real = deps.ledger.listExpensesForExport.bind(deps.ledger);
    let calls = 0;
    const failing: ExportDeps = {
      ...deps,
      ledger: {
        ...deps.ledger,
        ensureMonth: deps.ledger.ensureMonth.bind(deps.ledger),
        getTransactionMonthRange: deps.ledger.getTransactionMonthRange.bind(deps.ledger),
        listExpensesForExport: async (...args) => {
          calls += 1;
          return calls === 2
            ? { ok: false, error: { code: "VALIDATION", reason: "range.tooLong" } }
            : real(...args);
        },
      },
    };
    expect(await exportTransactions(failing)).toEqual({
      ok: false,
      error: { code: "VALIDATION", reason: "range.tooLong" },
    });
    calls = 0;
    const broken: ExportDeps = {
      ...failing,
      ledger: {
        ...failing.ledger,
        listExpensesForExport: async (...args) => {
          calls += 1;
          if (calls === 2) throw new Error("connection lost");
          return real(...args);
        },
      },
    };
    await expect(exportTransactions(broken)).rejects.toThrow("connection lost");
  });
});
