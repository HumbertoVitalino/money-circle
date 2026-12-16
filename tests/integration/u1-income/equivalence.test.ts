import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  type IncomeSource,
  type IncomeSourceAmount,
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

// Intent 261206, U1 (NFR8.3): the rules that exist in SQL and in TypeScript give the same answer
// over the same random scenarios (fixed seeds, so a failure repeats):
// - app.person_month_incomes against monthIncome (BR1.5, BR1.9);
// - the shares of app.month_split against splitProportionally (BR2.4: floor, leftover cents from
//   the largest income, ties to the earliest consent, then to the smallest membership id).
// Rows are written by the migration owner; app.person_month_incomes runs only for it (NFR2.2).
const admin = adminSql();
const appServer = appServerSql();

/** mulberry32: a small seeded generator, test-only. */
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

const SEEDS = [1, 7, 42, 2026, 31_337, 99_991];

let month: string;
let window: string[];

beforeAll(async () => {
  month = await currentMonth(admin);
  window = monthsBetween(shiftMonth(month, -23), month);
});

describe("app.person_month_incomes and monthIncome (BR1.5, BR1.9)", () => {
  let people: NamedPerson[];

  beforeAll(async () => {
    people = [];
    for (const [index, name] of ["Ana", "Beto", "Caio", "Duda"].entries()) {
      people.push(await arrangeNamedPerson(appServer, admin, `q${index}`, name));
    }
  });

  it.each(SEEDS)("gives the same income per person and month with seed %i", async (seed) => {
    const random = seeded(seed);
    const ids = people.map((p) => p.id);
    await admin`delete from app.income_source where person_id = any(${ids}::uuid[])`;
    const byPerson = new Map<string, { sources: IncomeSource[]; amounts: IncomeSourceAmount[] }>();

    for (const person of people) {
      const sources: IncomeSource[] = [];
      const amounts: IncomeSourceAmount[] = [];
      for (let s = random.int(0, 4); s > 0; s -= 1) {
        const startIndex = random.int(0, window.length - 1);
        const startMonth = window[startIndex]!;
        const endMonth = random.next() < 0.4 ? shiftMonth(startMonth, random.int(0, 14)) : null;
        const source = { sourceId: randomUUID(), name: `Fonte ${s}`, startMonth, endMonth };
        sources.push(source);
        const fromMonths = new Set([startMonth]);
        for (let c = random.int(0, 3); c > 0; c -= 1) {
          fromMonths.add(shiftMonth(startMonth, random.int(1, 20)));
        }
        for (const fromMonth of fromMonths) {
          amounts.push({
            sourceId: source.sourceId,
            fromMonth,
            amountCents: random.pick([1, 999_999_999, random.int(1, 2_000_000)]),
          });
        }
        await admin`insert into app.income_source (id, person_id, name, start_month, end_month)
                    values (${source.sourceId}, ${person.id}, ${source.name},
                            ${firstDay(startMonth)}, ${endMonth ? firstDay(endMonth) : null})`;
      }
      for (const row of amounts) {
        await admin`insert into app.income_source_amount (source_id, from_month, amount_cents)
                    values (${row.sourceId}, ${firstDay(row.fromMonth)}, ${row.amountCents})`;
      }
      byPerson.set(person.id, { sources, amounts });
    }

    const rows = await admin<{ person_id: string; month: string; income: string }[]>`
      select person_id, to_char(month, 'YYYY-MM') as month, income_cents::text as income
      from app.person_month_incomes(${ids}::uuid[], ${firstDay(window[0]!)}::date,
                                    ${firstDay(window.at(-1)!)}::date)`;
    const sql = new Map(rows.map((r) => [`${r.person_id} ${r.month}`, Number(r.income)]));
    expect(rows).toHaveLength(sql.size);

    let compared = 0;
    for (const person of people) {
      const data = byPerson.get(person.id)!;
      for (const at of window) {
        const typescript = monthIncome(data.sources, data.amounts, at).totalCents;
        // The SQL answers no row for a month without a source in force (income zero).
        expect(sql.get(`${person.id} ${at}`) ?? 0, `${person.name} ${at} seed ${seed}`).toBe(
          typescript,
        );
        compared += 1;
      }
    }
    expect(compared).toBe(people.length * window.length);
  });
});

describe("the shares of app.month_split and splitProportionally (BR2.4)", () => {
  let casa: SplitCasa;

  beforeAll(async () => {
    casa = await arrangeSplitCasa(appServer, admin, ["Ana", "Beto", "Caio", "Duda", "Eva"]);
    for (const member of casa.members) await giveConsent(appServer, casa, member);
  });

  it.each(SEEDS)("gives the same proportions and shares with seed %i", async (seed) => {
    const random = seeded(seed);
    const ids = casa.members.map((m) => m.membershipId);
    const people = casa.members.map((m) => m.person.id);
    await admin`delete from app.income_source where person_id = any(${people}::uuid[])`;
    await admin`delete from app.transaction where organizer_id = ${casa.organizerId}`;
    // Consent instants in a random order, two of them equal (the tie goes to the membership id).
    const base = Date.UTC(2026, 0, 1);
    const instants = casa.members.map(() => base + random.int(0, 3) * 60_000);
    for (const [index, membershipId] of ids.entries()) {
      await admin`update app.income_sharing_settings
                  set consent_accepted_at = ${new Date(instants[index]!)}
                  where membership_id = ${membershipId}`;
    }
    const consents = await admin<{ membership_id: string; at: string }[]>`
      select membership_id, to_char(consent_accepted_at at time zone 'UTC',
                                    'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as at
      from app.income_sharing_settings where organizer_id = ${casa.organizerId}`;

    // One source per member from the first month, with a new amount every month: equal incomes
    // are frequent (picked from a small set), as are totals that leave several cents over.
    const months = window.slice(-6);
    const incomes = new Map<string, number[]>();
    for (const member of casa.members) {
      const [row] = await admin<{ id: string }[]>`
        insert into app.income_source (person_id, name, start_month)
        values (${member.person.id}, 'Salário', ${firstDay(months[0]!)}) returning id`;
      const perMonth: number[] = [];
      for (const at of months) {
        const amount = random.pick([100_000, 333_333, random.int(1, 999_999_999)]);
        perMonth.push(amount);
        await admin`insert into app.income_source_amount (source_id, from_month, amount_cents)
                    values (${row!.id}, ${firstDay(at)}, ${amount})`;
      }
      incomes.set(member.membershipId, perMonth);
    }
    const totals = months.map(() => random.pick([1, 7, 100_003, random.int(1, 999_999_999)]));
    for (const [index, at] of months.entries()) {
      await arrangeExpense(admin, casa, { month: at, amountCents: totals[index]!, day: 1 });
    }

    for (const [index, at] of months.entries()) {
      const answer = await monthSplitAs(appServer, casa.members[0]!, casa.organizerId, at);
      expect(answer.status, `${at} seed ${seed}`).toBe("complete");
      const database = (answer.members as Record<string, unknown>[])
        .map((m) => ({
          id: String(m.membershipId),
          proportionBasisPoints: Number(m.proportionBasisPoints),
          shareCents: Number(m.shareCents),
        }))
        .sort((a, b) => a.id.localeCompare(b.id));
      const typescript = splitProportionally(
        totals[index]!,
        ids.map((id) => ({
          id,
          incomeCents: incomes.get(id)![index]!,
          consentAcceptedAt: consents.find((c) => c.membership_id === id)!.at,
        })),
      )
        .map((s) => ({
          id: s.id,
          proportionBasisPoints: s.proportionBasisPoints,
          shareCents: s.shareCents,
        }))
        .sort((a, b) => a.id.localeCompare(b.id));
      expect(database, `${at} seed ${seed}`).toEqual(typescript);
    }
  });
});
