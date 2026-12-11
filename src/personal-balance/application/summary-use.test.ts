import { describe, expect, it, vi } from "vitest";
import type { RecurringSeriesRecord } from "@/ledger/infrastructure/recurring-series-repository";
import {
  carriedPartial,
  storedPartial,
  storedSplitStatus,
  type StoredMonth,
  usableStoredMonths,
} from "@/personal-balance/domain/summary";
import {
  parseBalanceSummary,
  summaryPayload,
  UnexpectedSummaryAnswerError,
} from "@/personal-balance/infrastructure/balance-summary-repository";
import { ANA, CAIO, createBalanceWorld, type BalanceWorld } from "@/testing/balance-harness";
import { createPersonalBalancePort } from "./personal-balance-port";

// Intent 261206, U4 (ADR-012; BR4.1 to BR4.3, NFR9.1, NFR7.19): the stored monthly summary over the
// in-memory doubles. The months before the current one are stored after a computation and read
// back by the next one; a change in a past month invalidates from that month; the answer is always
// the one computed from the start; a failure to store is reported and changes no answer; the
// Pendências look for waiting splits only from the oldest stored month waiting.
const ORG_A = "0a000000-0000-4000-8000-000000000001";
const ORG_B = "0b000000-0000-4000-8000-000000000002";

function stored(month: string, organizers: StoredMonth["organizers"] = []): StoredMonth {
  return { month, incomeCents: 10, myExpensesCents: 5, closingCents: 5, organizers };
}

describe("the stored month (domain)", () => {
  it("stores waiting and left-unsettled only when they leave the month partial", () => {
    const base = { organizerId: ORG_A, month: "2026-09", myShareCents: 0, left: false };
    expect(
      storedSplitStatus({
        ...base,
        quotaSource: "waiting",
        partial: [{ organizerId: ORG_A, month: "2026-09", reason: "split-waiting" }],
      } as never),
    ).toBe("waiting");
    expect(storedSplitStatus({ ...base, quotaSource: "waiting", partial: [] } as never)).toBe(
      "none",
    );
    expect(
      storedSplitStatus({
        ...base,
        quotaSource: "left-unsettled",
        partial: [{ organizerId: ORG_A, month: "2026-09", reason: "left-unsettled" }],
      } as never),
    ).toBe("left-unsettled");
    for (const source of ["frozen", "complete", "no-split"] as const) {
      expect(storedSplitStatus({ ...base, quotaSource: source, partial: [] } as never)).toBe(
        source,
      );
    }
  });

  it("uses only the months that follow each other from the start, before the month asked", () => {
    const months = [stored("2026-07"), stored("2026-08"), stored("2026-10")];
    expect(usableStoredMonths(months, "2026-07", "2026-11").map((m) => m.month)).toEqual([
      "2026-07",
      "2026-08",
    ]);
    expect(usableStoredMonths(months, "2026-07", "2026-08").map((m) => m.month)).toEqual([
      "2026-07",
    ]);
    expect(usableStoredMonths(months, "2026-06", "2026-11")).toEqual([]);
  });

  it("carries the partial items of the stored months, oldest first, ordered by organizer", () => {
    const months = [
      stored("2026-07", [
        { organizerId: ORG_B, myShareCents: 0, splitStatus: "left-unsettled", left: true },
        { organizerId: ORG_A, myShareCents: 3, splitStatus: "waiting", left: false },
      ]),
      stored("2026-08", [
        { organizerId: ORG_A, myShareCents: 3, splitStatus: "complete", left: false },
      ]),
    ];
    expect(storedPartial(months[1]!)).toEqual([]);
    expect(carriedPartial(months)).toEqual([
      { organizerId: ORG_A, month: "2026-07", reason: "split-waiting" },
      { organizerId: ORG_B, month: "2026-07", reason: "left-unsettled" },
    ]);
  });
});

describe("the answer of app.my_balance_summary (repository)", () => {
  const answer = {
    fromMonth: "2026-10",
    version: "812:815:812,813",
    months: [
      {
        month: "2026-09",
        incomeCents: "300000",
        myExpensesCents: "20000",
        closingCents: "-380000",
        organizers: [
          { organizerId: ORG_A, myShareCents: "20000", splitStatus: "none", left: false },
        ],
      },
    ],
  };

  it("reads the cents from text, and writes them back as text", () => {
    const summary = parseBalanceSummary(answer);
    expect(summary).toEqual({
      fromMonth: "2026-10",
      version: "812:815:812,813",
      months: [
        {
          month: "2026-09",
          incomeCents: 300_000,
          myExpensesCents: 20_000,
          closingCents: -380_000,
          organizers: [
            { organizerId: ORG_A, myShareCents: 20_000, splitStatus: "none", left: false },
          ],
        },
      ],
    });
    expect(JSON.parse(summaryPayload(summary.months))).toEqual(answer.months);
  });

  it("refuses a value outside the safe integer, an unknown field or a bad status", () => {
    const overflow = structuredClone(answer);
    overflow.months[0]!.closingCents = "9007199254740993";
    expect(() => parseBalanceSummary(overflow)).toThrow(UnexpectedSummaryAnswerError);
    expect(() => parseBalanceSummary({ ...answer, extra: 1 })).toThrow(
      UnexpectedSummaryAnswerError,
    );
    const status = structuredClone(answer);
    status.months[0]!.organizers[0]!.splitStatus = "maybe";
    expect(() => parseBalanceSummary(status)).toThrow(UnexpectedSummaryAnswerError);
  });

  it("takes the version only as a snapshot of the read (plan Step 22)", () => {
    expect(parseBalanceSummary({ ...answer, version: "812:812:" }).version).toBe("812:812:");
    for (const version of ["7", "812:815", "812:815:x", 7, null]) {
      expect(() => parseBalanceSummary({ ...answer, version })).toThrow(
        UnexpectedSummaryAnswerError,
      );
    }
  });
});

describe("the invalidation marks (doubles; plan Step 22)", () => {
  const marksOf = (w: BalanceWorld) =>
    w.store.balanceDirtyLog.filter((d) => d.personId === ANA).map((d) => d.fromMonth);

  it("each change only appends a mark, and the next computation consumes them", async () => {
    const w = await anaWorld();
    await w.balancePort(ANA).getMonthBalance("2026-11");
    expect(marksOf(w)).toEqual([]);
    await w.expense(ANA, w.pessoal, { amountCents: 1_000, occurredOn: "2026-10-20" });
    await w.expense(ANA, w.pessoal, { amountCents: 2_000, occurredOn: "2026-09-20" });
    const summary = await w.balanceDeps(ANA).summary!.read("2026-11");
    expect(marksOf(w)).toEqual(["2026-10", "2026-09"]);
    // The stored months from the smallest mark on are not served, but stay until written again.
    expect(summary.fromMonth).toBe("2026-09");
    expect(summary.months.map((m) => m.month)).toEqual(["2026-08"]);
    expect(w.store.balanceSummary.filter((s) => s.personId === ANA)).toHaveLength(3);
    const after = await w.balancePort(ANA).getMonthBalance("2026-11");
    expect(after).toEqual(await fromStart(w).getMonthBalance("2026-11"));
    expect(marksOf(w)).toEqual([]);
  });

  it("a write reaching a mark its read did not see writes nothing and consumes nothing", async () => {
    const w = await anaWorld();
    const summary = w.balanceDeps(ANA).summary!;
    const read = await summary.read("2026-11");
    await w.expense(ANA, w.pessoal, { amountCents: 1_000, occurredOn: "2026-09-20" });
    expect(await summary.save(read.version, [stored("2026-08"), stored("2026-09")])).toBe(false);
    expect(w.store.balanceSummary.filter((s) => s.personId === ANA)).toEqual([]);
    expect(marksOf(w)).toContain("2026-09");
  });

  it("a mark its read did not see, after the months written, keeps them and stays (20261208220000)", async () => {
    const w = await anaWorld();
    const summary = w.balanceDeps(ANA).summary!;
    const read = await summary.read("2026-11");
    await w.expense(ANA, w.pessoal, { amountCents: 1_000, occurredOn: "2026-09-20" });
    expect(await summary.save(read.version, [stored("2026-08")])).toBe(true);
    expect(w.store.balanceSummary.filter((s) => s.personId === ANA).map((s) => s.month)).toEqual([
      "2026-08",
    ]);
    // Not consumed: the next read serves August and computes September on again.
    expect(marksOf(w)).toContain("2026-09");
    const next = await summary.read("2026-11");
    expect(next.fromMonth).toBe("2026-09");
    expect(next.months.map((m) => m.month)).toEqual(["2026-08"]);
  });

  it("an occurrence of the current month written by the computation itself does not keep it from storing", async () => {
    const w = await anaWorld();
    // A series of Pessoal up to date until October: the computation of November writes its
    // occurrence (contract 2), which marks Ana from November, after the read of the summary.
    w.store.series.push(seriesOf(w, "2026-10"));
    const first = await w.balancePort(ANA).getMonthBalance("2026-11");
    expect(w.store.balanceSummary.filter((s) => s.personId === ANA).map((s) => s.month)).toEqual([
      "2026-08",
      "2026-09",
      "2026-10",
    ]);
    // The mark of the occurrence stays (the read did not see it); it touches no stored month.
    expect(marksOf(w)).toEqual(["2026-11"]);
    const deps = w.balanceDeps(ANA);
    const totals = vi.spyOn(deps.income, "getMonthlyIncomeTotals");
    expect(await createPersonalBalancePort(deps).getMonthBalance("2026-11")).toEqual(first);
    expect(totals).toHaveBeenCalledWith("2026-11", "2026-11");
    expect(first).toEqual(await fromStart(w).getMonthBalance("2026-11"));
  });

  it("a write that stops before the previous month marks the months after it again", async () => {
    const w = await anaWorld();
    await w.balancePort(ANA).getMonthBalance("2026-11");
    await w.expense(ANA, w.pessoal, { amountCents: 1_000, occurredOn: "2026-08-20" });
    // September asked: only August and September are computed and written again; October, stored
    // before the change, is still to compute.
    expect(await w.balancePort(ANA).getMonthBalance("2026-09")).toEqual(
      await fromStart(w).getMonthBalance("2026-09"),
    );
    expect(marksOf(w)).toEqual(["2026-10"]);
    expect(await w.balancePort(ANA).getMonthBalance("2026-11")).toEqual(
      await fromStart(w).getMonthBalance("2026-11"),
    );
    expect(marksOf(w)).toEqual([]);
  });

  it("refuses a version that is not one of its reads", async () => {
    const w = await anaWorld();
    await expect(w.balanceDeps(ANA).summary!.save("x", [])).rejects.toMatchObject({
      code: "22023",
    });
  });
});

/** Ana: R$ 1.000,00 from September, R$ 3.000,00 of income a month, Pessoal expenses. */
async function anaWorld(): Promise<BalanceWorld> {
  const w = await createBalanceWorld();
  await w.wealthAt(ANA, "2026-08", 100_000);
  w.addSource(ANA, { startMonth: "2026-08", amountCents: 300_000 });
  w.addSource(CAIO, { startMonth: "2026-08", amountCents: 100_000 });
  await w.consent(ANA);
  await w.expense(ANA, w.pessoal, { amountCents: 20_000, occurredOn: "2026-09-05" });
  await w.expense(ANA, w.pessoal, { amountCents: 30_000, occurredOn: "2026-10-05" });
  return w;
}

/** A monthly R$ 90,00 series of Ana's Pessoal since August, materialised up to `upTo`. */
function seriesOf(w: BalanceWorld, upTo: string): RecurringSeriesRecord {
  const membership = w.store.memberships.find(
    (m) => m.organizerId === w.pessoal && m.personId === ANA && m.status === "active",
  )!;
  const category = w.store.categories.find(
    (c) => c.organizerId === w.pessoal && c.kind === "expense",
  )!;
  return {
    seriesId: crypto.randomUUID(),
    organizerId: w.pessoal,
    kind: "expense",
    amountCents: 9_000,
    categoryId: category.categoryId,
    description: null,
    dayOfMonth: 10,
    startMonth: "2026-08",
    endMonth: null,
    lastMaterializedMonth: upTo,
    authorMembershipId: membership.id,
    idempotencyKey: null,
    createdAt: new Date(0).toISOString(),
    ownership: null,
    ownerMembershipId: null,
    confirmationStatus: null,
    confirmationAnsweredAt: null,
    confirmationRevision: 0,
    paidWithBenefitId: null,
  };
}

function fromStart(w: BalanceWorld) {
  return createPersonalBalancePort({ ...w.balanceDeps(ANA), summary: undefined });
}

describe("the computation over the stored summary (ADR-012)", () => {
  it("stores the past months, never the current one, and reads them back", async () => {
    const w = await anaWorld();
    const first = await w.balancePort(ANA).getMonthBalance("2026-11");
    expect(w.store.balanceSummary.filter((s) => s.personId === ANA).map((s) => s.month)).toEqual([
      "2026-08",
      "2026-09",
      "2026-10",
    ]);
    // The next computation reads only the current month.
    const deps = w.balanceDeps(ANA);
    const totals = vi.spyOn(deps.income, "getMonthlyIncomeTotals");
    const again = await createPersonalBalancePort(deps).getMonthBalance("2026-11");
    expect(again).toEqual(first);
    expect(totals).toHaveBeenCalledWith("2026-11", "2026-11");
    expect(again).toEqual(await fromStart(w).getMonthBalance("2026-11"));
  });

  it("a change in a past month invalidates from that month, and the answer follows it (NFR9.1)", async () => {
    const w = await anaWorld();
    await w.balancePort(ANA).getMonthBalance("2026-11");
    await w.expense(ANA, w.pessoal, { amountCents: 7_000, occurredOn: "2026-09-20" });
    const after = await w.balancePort(ANA).getMonthBalance("2026-11");
    expect(after).toEqual(await fromStart(w).getMonthBalance("2026-11"));
    expect(after.ok && after.value.closingCents).toBe(100_000 + 4 * 300_000 - 57_000);
  });

  it("a failure to store is reported with the months and changes no answer (NFR7.19)", async () => {
    const w = await anaWorld();
    const failure = new Error("connection lost");
    const reported = vi.fn();
    const deps = w.balanceDeps(ANA);
    const port = createPersonalBalancePort({
      ...deps,
      summary: {
        read: deps.summary!.read,
        save: async () => {
          throw failure;
        },
      },
      onSummarySaveFailed: reported,
    });
    const answer = await port.getMonthBalance("2026-11");
    expect(answer).toEqual(await fromStart(w).getMonthBalance("2026-11"));
    expect(reported).toHaveBeenCalledWith(failure, ["2026-08", "2026-09", "2026-10"]);
  });

  it("an older month asked is computed from the stored months before it", async () => {
    const w = await anaWorld();
    await w.balancePort(ANA).getMonthBalance("2026-11");
    expect(await w.balancePort(ANA).getMonthBalance("2026-09")).toEqual(
      await fromStart(w).getMonthBalance("2026-09"),
    );
  });
});

describe("the range of the waiting splits (Pendências; ADR-012)", () => {
  it("is only the current month without a starting wealth", async () => {
    const w = await createBalanceWorld();
    expect(await w.balancePort(ANA).waitingRange()).toEqual({ from: "2026-11", to: "2026-11" });
  });

  it("starts at the start month without a summary, and after the stored months with one", async () => {
    const w = await anaWorld();
    expect(await fromStart(w).waitingRange()).toEqual({ from: "2026-08", to: "2026-11" });
    expect(await w.balancePort(ANA).waitingRange()).toEqual({ from: "2026-08", to: "2026-11" });
    await w.balancePort(ANA).getMonthBalance("2026-11");
    expect(await w.balancePort(ANA).waitingRange()).toEqual({ from: "2026-11", to: "2026-11" });
  });

  it("starts at the oldest stored month waiting", async () => {
    const w = await anaWorld();
    await w.balancePort(ANA).getMonthBalance("2026-11");
    // September stored as waiting for Casa (as when a split expense waits for Caio's consent).
    w.store.balanceSummary
      .filter((s) => s.personId === ANA && s.month === "2026-09")
      .forEach((s) => {
        s.organizers = [
          { organizerId: w.casa, myShareCents: 0, splitStatus: "waiting", left: false },
        ];
      });
    expect(await w.balancePort(ANA).waitingRange()).toEqual({ from: "2026-09", to: "2026-11" });
  });
});
