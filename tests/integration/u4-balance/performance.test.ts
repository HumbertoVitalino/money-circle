import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { balanceDepsFor, type BalanceServices } from "@/app/_server/personal-balance-deps";
import { servicesFor, type Services } from "@/app/_server/use-cases";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import {
  arrangeBalanceVolume,
  type BalanceVolume,
  dropBalanceVolume,
} from "../support/balance-volume";
import { adminSql, createAuthUser } from "../support/db";
import { shiftMonth } from "../support/ledger";

// Intent 261206, U4: the server targets of performance-requirements (NFR1.32 to NFR1.38, NFR1.41,
// NFR1.42, NFR1.46) against the local Supabase, with the reference volume of Q1
// (reference-volume.sql: 3 shared organizers of 10 members with 10.000 expenses each over 36
// months, her Pessoal with 1.000, her 3 sources with an adjustment and a one-off a month, her
// starting wealth 36 months ago, and 1.000 background organizers). Each target: 10 warm-up runs,
// then 100 measures, and the p95 as the 95th smallest of the 100, as in U1 to U3. Every measure
// opens the person's transaction and builds the ports as the server does (servicesFor and
// balanceDepsFor), so nothing is memoized between two measures. The p95 of each step of the
// NFR1.32 budget is printed to the CI report. ADR-012: the balance is measured with the stored
// summary up to date, after a change in the current month and after a change in the oldest month
// (the 36 months again); the 60 months of NFR1.42 are measured from the start, without it.
const admin = adminSql();

const WARMUPS = 10;
const MEASURES = 100;
const SLOW = 900_000;

let volume: BalanceVolume;
const report: Record<string, string> = {};

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1]!;
}

/** `before` runs ahead of each run, outside the measure (ADR-012: a change to invalidate). */
async function measure(
  name: string,
  work: () => Promise<void>,
  before?: (run: number) => Promise<void>,
): Promise<number> {
  for (let run = 0; run < WARMUPS; run += 1) {
    await before?.(run);
    await work();
  }
  const samples: number[] = [];
  for (let run = 0; run < MEASURES; run += 1) {
    await before?.(WARMUPS + run);
    const started = performance.now();
    await work();
    samples.push(performance.now() - started);
  }
  const value = p95(samples);
  report[name] = `${value.toFixed(1)} ms`;
  return value;
}

/**
 * Runs `work` as the measured person, over fresh ports, in a transaction that commits. ADR-012:
 * with the stored summary, as the server does, unless `withoutSummary` (the computation from the
 * start, the worst case).
 */
function read<T>(
  work: (balance: BalanceServices, services: Services) => Promise<T>,
  options: { withoutSummary?: boolean } = {},
): Promise<T> {
  return withPersonTransaction(volume.person, (tx) => {
    const services = servicesFor(tx, volume.person.id);
    return work(balanceDepsFor(tx, services, options), services);
  });
}

/** A change of one expense of her Pessoal in `month` (owner), which invalidates from that month. */
async function changeExpenseIn(month: string): Promise<() => Promise<void>> {
  let [row] = await admin<{ id: string }[]>`
    select id from app.transaction
    where organizer_id = ${volume.pessoal} and kind = 'expense'
      and recurring_series_id is null and installment_purchase_id is null
      and to_char(occurred_on, 'YYYY-MM') = ${month}
    order by id limit 1`;
  if (!row) {
    // The volume writes only days before today: the current month may still be empty.
    [row] = await admin<{ id: string }[]>`
      insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                   author_membership_id, idempotency_key)
      select t.organizer_id, 'expense', 1000, t.category_id, ${`${month}-01`}::date,
             t.author_membership_id, gen_random_uuid()
      from app.transaction t
      where t.organizer_id = ${volume.pessoal} and t.kind = 'expense'
      limit 1
      returning id`;
  }
  expect(row, `an expense of her Pessoal in ${month}`).toBeDefined();
  let step = 0;
  return async () => {
    step += 1;
    await admin`update app.transaction set amount_cents = amount_cents + ${step % 2 === 0 ? -1 : 1}
                where id = ${row!.id}`;
  };
}

function okValue<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}

/** Moves her starting wealth to start `months` months before the current month (owner). */
async function startWealthBack(months: number): Promise<void> {
  await admin.begin(async (tx) => {
    await tx`delete from app.starting_wealth where person_id = ${volume.person.id}`;
    await tx`insert into app.starting_wealth (person_id, amount_cents, start_month)
             values (${volume.person.id}, 5000000,
                     ${`${shiftMonth(volume.month, -(months - 1))}-01`}::date)`;
  });
}

beforeAll(async () => {
  const person = await createAuthUser("u4vol", "Pessoa de Referência");
  volume = await arrangeBalanceVolume(admin, person);
  expect(volume.casas).toHaveLength(3);
}, SLOW);

afterAll(async () => {
  // The CI report: the p95 of each measure, the steps of the NFR1.32 budget included.
  console.info(`U4 performance (p95 of ${MEASURES}):\n${JSON.stringify(report, null, 2)}`);
  if (volume) await dropBalanceVolume(admin, volume);
  await closeDatabase();
}, SLOW);

describe("server targets of U4 (NFR1.32 to NFR1.38, NFR1.41, NFR1.42, NFR1.46)", () => {
  it(
    "the steps of the budget: starting wealth up to 50 ms and the incomes of 36 months up to 200 ms (NFR1.46)",
    async () => {
      const wealth = await measure("getStartingWealth", async () => {
        const value = okValue(await read((b) => b.personalBalance.getStartingWealth()));
        expect(value?.startMonth).toBe(volume.first);
      });
      const incomes = await measure("getMonthlyIncomeTotals (36 months)", async () => {
        const value = okValue(
          await read((b) => b.income.getMonthlyIncomeTotals(volume.first, volume.month)),
        );
        expect(value).toHaveLength(36);
      });
      expect(wealth, `getStartingWealth: p95 ${wealth.toFixed(1)} ms`).toBeLessThan(50);
      expect(incomes, `getMonthlyIncomeTotals: p95 ${incomes.toFixed(1)} ms`).toBeLessThan(200);
    },
    SLOW,
  );

  it(
    "getMyShareInputs of 36 months over her 4 organizers up to 400 ms, and of 12 months up to 250 ms (NFR1.33)",
    async () => {
      const all = await measure("getMyShareInputs (36 months)", async () => {
        const value = okValue(
          await read((_b, s) => s.ledger.getMyShareInputs(volume.first, volume.month)),
        );
        expect(value.length).toBeGreaterThan(0);
      });
      const year = await measure("getMyShareInputs (12 months)", async () => {
        okValue(
          await read((_b, s) =>
            s.ledger.getMyShareInputs(shiftMonth(volume.month, -11), volume.month),
          ),
        );
      });
      expect(all, `36 months: p95 ${all.toFixed(1)} ms`).toBeLessThan(400);
      expect(year, `12 months: p95 ${year.toFixed(1)} ms`).toBeLessThan(250);
    },
    SLOW,
  );

  // Plan decision after Step 17: NFR1.34 is measured on the path the panel takes with the stored
  // summary (computeMonth asks getMyShares only from the first month without summary): the
  // current month alone (summary up to date, or a change in the current month) and the redo after
  // a change in the previous month. The 36 months from the start no longer happen on the panel:
  // their time goes to the CI report only.
  it(
    "getMyShares on the panel's path: the current month and the redo after a change in the previous month, p95 up to 500 ms each (NFR1.34)",
    async () => {
      const previous = shiftMonth(volume.month, -1);
      const current = await measure("getMyShares (current month)", async () => {
        const shares = okValue(
          await read((b) => b.incomeSplit.getMyShares(volume.month, volume.month)),
        );
        expect(shares).toHaveLength(3);
      });
      const redo = await measure("getMyShares (redo from the previous month)", async () => {
        const shares = okValue(
          await read((b) => b.incomeSplit.getMyShares(previous, volume.month)),
        );
        expect(shares).toHaveLength(3 * 2);
      });
      expect(current, `current month: p95 ${current.toFixed(1)} ms`).toBeLessThan(500);
      expect(redo, `redo from the previous month: p95 ${redo.toFixed(1)} ms`).toBeLessThan(500);
    },
    SLOW,
  );

  it(
    "getMyShares of 36 months over the 3 shared organizers: measured for the report only (NFR1.34, plan decision)",
    async () => {
      await measure("getMyShares (36 months, report only)", async () => {
        const shares = okValue(
          await read((b) => b.incomeSplit.getMyShares(volume.first, volume.month)),
        );
        expect(shares).toHaveLength(3 * 36);
      });
    },
    SLOW,
  );

  it(
    "getMonthBalance of the current month over 36 months: p95 up to 1 s with the summary up to date (NFR1.32, the gate of B4)",
    async () => {
      const value = await measure("getMonthBalance (36 months, summary up to date)", async () => {
        const balance = okValue(await read((b) => b.personalBalance.getMonthBalance(volume.month)));
        expect(balance.month).toBe(volume.month);
      });
      expect(value, `getMonthBalance: p95 ${value.toFixed(1)} ms`).toBeLessThan(1_000);
      const [stored] = await admin<{ count: number }[]>`
        select count(*)::int as count from app.balance_month_summary
        where person_id = ${volume.person.id}`;
      expect(stored!.count, "the 35 past months are stored").toBe(35);
    },
    SLOW,
  );

  it(
    "getMonthBalance after a change in the current month: p95 up to 1 s (NFR1.32, ADR-012)",
    async () => {
      const change = await changeExpenseIn(volume.month);
      const value = await measure(
        "getMonthBalance (after a change in the current month)",
        async () => {
          okValue(await read((b) => b.personalBalance.getMonthBalance(volume.month)));
        },
        change,
      );
      expect(value, `current-month change: p95 ${value.toFixed(1)} ms`).toBeLessThan(1_000);
    },
    SLOW,
  );

  it(
    "getMonthBalance after a change in the oldest month (the 36 months again): measured for the report, under the 2 s of NFR1.42 (ADR-012)",
    async () => {
      const change = await changeExpenseIn(volume.first);
      const value = await measure(
        "getMonthBalance (after a change in the oldest month)",
        async () => {
          okValue(await read((b) => b.personalBalance.getMonthBalance(volume.month)));
        },
        change,
      );
      expect(value, `oldest-month change: p95 ${value.toFixed(1)} ms`).toBeLessThan(2_000);
    },
    SLOW,
  );

  it(
    "getMyMonthBreakdown and getMyMonthExpenses of the month: p95 up to 500 ms each (NFR1.36)",
    async () => {
      const breakdown = await measure("getMyMonthBreakdown", async () => {
        const value = okValue(
          await read((b) => b.personalBalance.getMyMonthBreakdown(volume.month)),
        );
        expect(value.byOrganizer).toHaveLength(4);
      });
      const expenses = await measure("getMyMonthExpenses", async () => {
        const value = okValue(
          await read((b) => b.personalBalance.getMyMonthExpenses(volume.month)),
        );
        expect(value.length).toBeGreaterThan(0);
      });
      expect(breakdown, `breakdown: p95 ${breakdown.toFixed(1)} ms`).toBeLessThan(500);
      expect(expenses, `expenses: p95 ${expenses.toFixed(1)} ms`).toBeLessThan(500);
    },
    SLOW,
  );

  it(
    "the Pendências (to confirm, refused and the splits waiting for her): p95 up to 600 ms (NFR1.37)",
    async () => {
      const value = await measure("Pendências", async () => {
        // ADR-012: the waiting splits are looked up only from the oldest stored month waiting, or
        // from the first month without summary.
        const [pending, refused, waiting] = await read(async (b, s) => {
          const range = await b.personalBalance.waitingRange();
          return Promise.all([
            s.ledger.listMyPendingConfirmations(),
            s.ledger.listMyRefusedExpenses(),
            b.incomeSplit.listWaitingSplits(range.from, range.to),
          ]);
        });
        // By the generator: 50 pending for her and 50 refused of hers in the first organizer.
        expect(okValue(pending)).toHaveLength(50);
        expect(okValue(refused)).toHaveLength(50);
        okValue(waiting);
      });
      expect(value).toBeLessThan(600);
    },
    SLOW,
  );

  it(
    "the top of the organizer: getMonthExpenseTotals and getMyOrganizerShare up to 300 ms each (NFR1.38)",
    async () => {
      const casa = volume.casas[0]!;
      const totals = await measure("getMonthExpenseTotals", async () => {
        const value = okValue(
          await read((b) => b.monthlyOverview.getMonthExpenseTotals([casa], volume.month)),
        );
        expect(value[0]!.outsideTotalCents).toBeGreaterThanOrEqual(0);
      });
      const share = await measure("getMyOrganizerShare", async () => {
        okValue(await read((b) => b.personalBalance.getMyOrganizerShare(casa, volume.month)));
      });
      expect(totals, `totals: p95 ${totals.toFixed(1)} ms`).toBeLessThan(300);
      expect(share, `share: p95 ${share.toFixed(1)} ms`).toBeLessThan(300);
    },
    SLOW,
  );

  it(
    "the share inputs grow with the months, not with the expenses: at most 6.480 rows, the same when the expenses double (NFR1.41)",
    async () => {
      const rows = async () =>
        okValue(await read((_b, s) => s.ledger.getMyShareInputs(volume.first, volume.month)))
          .length;
      const before = await rows();
      expect(before).toBeLessThanOrEqual(36 * 4 * 15 * 3);
      await admin.begin(async (tx) => {
        await tx`select set_config('app.ledger_confirmation_write', 'on', true)`;
        await tx`
          insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                       author_membership_id, idempotency_key, ownership,
                                       owner_membership_id, confirmation_status,
                                       confirmation_answered_at, description)
          select organizer_id, kind, amount_cents, category_id, occurred_on, author_membership_id,
                 gen_random_uuid(), ownership, owner_membership_id, confirmation_status,
                 confirmation_answered_at, 'dobro'
          from app.transaction
          where organizer_id = any(${[...volume.casas, volume.pessoal]}::uuid[])
            and recurring_series_id is null and installment_purchase_id is null`;
      });
      try {
        expect(await rows()).toBe(before);
      } finally {
        await admin`delete from app.transaction
                    where organizer_id = any(${[...volume.casas, volume.pessoal]}::uuid[])
                      and description = 'dobro'`;
      }
    },
    SLOW,
  );

  it(
    "getMonthBalance over 60 months: p95 up to 2 s, recorded in the report (NFR1.42)",
    async () => {
      await startWealthBack(60);
      try {
        // The worst case: the 60 months computed from the start, without the stored summary.
        const value = await measure("getMonthBalance (60 months, from the start)", async () => {
          okValue(
            await read((b) => b.personalBalance.getMonthBalance(volume.month), {
              withoutSummary: true,
            }),
          );
        });
        expect(value, `60 months: p95 ${value.toFixed(1)} ms`).toBeLessThan(2_000);
      } finally {
        await startWealthBack(36);
      }
    },
    SLOW,
  );
});
