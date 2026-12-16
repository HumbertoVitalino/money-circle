import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { monthReadiness } from "@/income-split/domain/month-split";
import {
  type IncomeSource,
  type IncomeSourceAdjustment,
  type IncomeSourceAmount,
  isInForce,
  monthIncome,
} from "@/personal-income/domain/income-source";
import { splitProportionally } from "@/shared-kernel/money";
import { adminSql, appServerSql } from "../support/db";
import {
  arrangeExpense,
  arrangeSplitCasa,
  firstDay,
  giveConsent,
  monthSplitAs,
  type SplitCasa,
} from "../support/income-split";
import { currentMonth, monthsBetween, shiftMonth } from "../support/ledger";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";

// Intent 261206, U2 (NFR8.6): the rules that exist in SQL and in TypeScript give the same answer
// over the same random scenarios (fixed seeds, so a failure repeats), now with adjustments,
// adjustments to zero, ended sources and one-off incomes (which never enter):
// - app.person_month_incomes against monthIncome with the adjustments (BR1.5, BR3.1), and its row
//   exactly when a source is in force (BR3.6);
// - the readiness and the shares of app.month_split against monthReadiness and
//   splitProportionally (BR3.6, D-01), members at zero included.
// Rows are written by the migration owner; app.person_month_incomes runs only for it (NFR2.10).
const admin = adminSql();
const appServer = appServerSql();

function seeded(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: readonly T[]): T => items[int(0, items.length - 1)]!;
  return { next, int, pick };
}

const SEEDS = [3, 11, 64, 2026, 27_182, 88_001];

let month: string;
let window: string[];

beforeAll(async () => {
  month = await currentMonth(admin);
  window = monthsBetween(shiftMonth(month, -17), month);
});

describe("app.person_month_incomes and monthIncome with adjustments (BR1.5, BR3.1, BR3.6)", () => {
  let people: NamedPerson[];

  beforeAll(async () => {
    people = [];
    for (const [index, name] of ["Ana", "Beto", "Caio", "Duda"].entries()) {
      people.push(await arrangeNamedPerson(appServer, admin, `w${index}`, name));
    }
  });

  it.each(SEEDS)("gives the same income and the same rows with seed %i", async (seed) => {
    const random = seeded(seed);
    const ids = people.map((p) => p.id);
    await admin`delete from app.income_one_off where person_id = any(${ids}::uuid[])`;
    await admin`delete from app.income_source where person_id = any(${ids}::uuid[])`;
    const byPerson = new Map<
      string,
      {
        sources: IncomeSource[];
        amounts: IncomeSourceAmount[];
        adjustments: IncomeSourceAdjustment[];
      }
    >();

    for (const person of people) {
      const sources: IncomeSource[] = [];
      const amounts: IncomeSourceAmount[] = [];
      const adjustments: IncomeSourceAdjustment[] = [];
      for (let s = random.int(0, 3); s > 0; s -= 1) {
        const startMonth = window[random.int(0, window.length - 1)]!;
        const endMonth = random.next() < 0.4 ? shiftMonth(startMonth, random.int(0, 10)) : null;
        const source = { sourceId: randomUUID(), name: `Fonte ${s}`, startMonth, endMonth };
        sources.push(source);
        const fromMonths = new Set([startMonth]);
        for (let c = random.int(0, 2); c > 0; c -= 1) {
          fromMonths.add(shiftMonth(startMonth, random.int(1, 12)));
        }
        await admin`insert into app.income_source (id, person_id, name, start_month, end_month)
                    values (${source.sourceId}, ${person.id}, ${source.name},
                            ${firstDay(startMonth)}, ${endMonth ? firstDay(endMonth) : null})`;
        for (const fromMonth of fromMonths) {
          const row = {
            sourceId: source.sourceId,
            fromMonth,
            amountCents: random.pick([1, 999_999_999, random.int(1, 2_000_000)]),
          };
          amounts.push(row);
          await admin`insert into app.income_source_amount (source_id, from_month, amount_cents)
                      values (${row.sourceId}, ${firstDay(row.fromMonth)}, ${row.amountCents})`;
        }
        // Adjustments in months in force, zero frequent; and some after the end, which never count.
        for (let a = random.int(0, 4); a > 0; a -= 1) {
          const at = shiftMonth(startMonth, random.int(0, 12));
          if (
            at > month ||
            adjustments.some((x) => x.sourceId === source.sourceId && x.month === at)
          )
            continue;
          const row = {
            sourceId: source.sourceId,
            month: at,
            amountCents: random.pick([0, 0, 999_999_999, random.int(0, 2_000_000)]),
          };
          adjustments.push(row);
          await admin`insert into app.income_source_adjustment (source_id, month, amount_cents)
                      values (${row.sourceId}, ${firstDay(row.month)}, ${row.amountCents})`;
        }
      }
      // One-off incomes never enter the income of the split.
      for (let o = random.int(0, 3); o > 0; o -= 1) {
        await admin`insert into app.income_one_off (person_id, received_on, amount_cents,
                                                    description, idempotency_key)
                    values (${person.id}, ${`${window[random.int(0, window.length - 1)]!}-01`},
                            ${random.int(1, 999_999_999)}, 'Avulsa', ${randomUUID()})`;
      }
      byPerson.set(person.id, { sources, amounts, adjustments });
    }

    const rows = await admin<{ person_id: string; month: string; income: string }[]>`
      select person_id, to_char(month, 'YYYY-MM') as month, income_cents::text as income
      from app.person_month_incomes(${ids}::uuid[], ${firstDay(window[0]!)}::date,
                                    ${firstDay(window.at(-1)!)}::date)`;
    const sql = new Map(rows.map((r) => [`${r.person_id} ${r.month}`, Number(r.income)]));
    expect(rows).toHaveLength(sql.size);

    for (const person of people) {
      const data = byPerson.get(person.id)!;
      for (const at of window) {
        const label = `${person.name} ${at} seed ${seed}`;
        const typescript = monthIncome(data.sources, data.amounts, at, data.adjustments);
        const inForce = data.sources.some((s) => isInForce(s, at));
        // A row if, and only if, a source is in force (BR3.6), with the same income.
        expect(sql.has(`${person.id} ${at}`), label).toBe(inForce);
        expect(sql.get(`${person.id} ${at}`) ?? 0, label).toBe(typescript.totalCents);
      }
    }
  });
});

describe("the readiness and the shares of app.month_split (BR3.6, D-01)", () => {
  let casa: SplitCasa;

  beforeAll(async () => {
    casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio", "Duda"]);
    for (const member of casa.members) await giveConsent(appServer, casa, member);
  });

  it.each(SEEDS)("gives the same readiness, proportions and shares with seed %i", async (seed) => {
    const random = seeded(seed);
    const ids = casa.members.map((m) => m.membershipId);
    const people = casa.members.map((m) => m.person.id);
    await admin`delete from app.income_source where person_id = any(${people}::uuid[])`;
    await admin`delete from app.transaction where organizer_id = ${casa.organizerId}`;
    const consents = await admin<{ membership_id: string; at: string }[]>`
      select membership_id, to_char(consent_accepted_at at time zone 'UTC',
                                    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as at
      from app.income_sharing_settings where organizer_id = ${casa.organizerId}`;

    const months = window.slice(-6);
    // Per member and month: no source in force (undefined), or the income with the adjustment.
    const incomes = new Map<string, (number | undefined)[]>();
    for (const member of casa.members) {
      const start = random.int(0, 2);
      const [row] = await admin<{ id: string }[]>`
        insert into app.income_source (person_id, name, start_month)
        values (${member.person.id}, 'Salário', ${firstDay(months[start]!)}) returning id`;
      const base = random.pick([100_000, 333_333, random.int(1, 999_999_999)]);
      await admin`insert into app.income_source_amount (source_id, from_month, amount_cents)
                  values (${row!.id}, ${firstDay(months[start]!)}, ${base})`;
      const perMonth: (number | undefined)[] = [];
      for (const [index, at] of months.entries()) {
        if (index < start) {
          perMonth.push(undefined);
          continue;
        }
        const adjusted = random.next() < 0.5 ? random.pick([0, 0, random.int(0, 500_000)]) : null;
        if (adjusted !== null) {
          await admin`insert into app.income_source_adjustment (source_id, month, amount_cents)
                      values (${row!.id}, ${firstDay(at)}, ${adjusted})`;
        }
        perMonth.push(adjusted ?? base);
      }
      incomes.set(member.membershipId, perMonth);
    }
    const totals = months.map(() => random.pick([1, 7, 100_003, random.int(1, 999_999_999)]));
    for (const [index, at] of months.entries()) {
      await arrangeExpense(admin, casa, { month: at, amountCents: totals[index]!, day: 1 });
    }

    for (const [index, at] of months.entries()) {
      const label = `${at} seed ${seed}`;
      const answer = await monthSplitAs(appServer, casa.members[0]!, casa.organizerId, at);
      const lines = new Map(
        (answer.members as Record<string, unknown>[]).map((m) => [String(m.membershipId), m]),
      );
      const members = ids.map((id) => ({
        hasSource: incomes.get(id)![index] !== undefined,
        hasConsent: true,
        incomeCents: incomes.get(id)![index] ?? 0,
      }));
      const readiness = monthReadiness(members);
      expect(answer.status, label).toBe(readiness.ready ? "complete" : "missing");
      for (const [i, id] of ids.entries()) {
        expect(lines.get(id)?.missingReason ?? null, `${label} ${i}`).toBe(readiness.reasons[i]);
      }
      if (!readiness.ready) continue;
      const typescript = splitProportionally(
        totals[index]!,
        ids.map((id, i) => ({
          id,
          incomeCents: members[i]!.incomeCents,
          consentAcceptedAt: consents.find((c) => c.membership_id === id)!.at,
        })),
      );
      for (const share of typescript) {
        expect(
          {
            proportionBasisPoints: Number(lines.get(share.id)!.proportionBasisPoints),
            shareCents: Number(lines.get(share.id)!.shareCents),
          },
          label,
        ).toEqual({
          proportionBasisPoints: share.proportionBasisPoints,
          shareCents: share.shareCents,
        });
      }
    }
  });
});
