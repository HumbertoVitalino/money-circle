import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { servicesFor } from "@/app/_server/use-cases";
import { answerConfirmation } from "@/ledger/application/answer-confirmation";
import { changeOwnership } from "@/ledger/application/change-ownership";
import { editTransaction } from "@/ledger/application/edit-transaction";
import { recordTransaction } from "@/ledger/application/record-transaction";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql, asPerson, type Sql } from "../support/db";
import type { SplitMember } from "../support/income-split";
import { arrangeCard, arrangePurchase, arrangeSeries, shiftMonth } from "../support/ledger";
import {
  arrangeOwnershipVolume,
  dropOwnershipVolume,
  type OwnershipVolume,
} from "../support/ownership-volume";

// Intent 261206, U3: the server targets of performance-requirements (NFR1.19 to NFR1.24 and
// NFR1.26) against the local Supabase, with the volume of Q1 and the background
// (support/ownership-volume.ts). Each target: 10 warm-up runs, then 100 measures, and the p95 as
// the 95th smallest of the 100 (performance-design, as U1 and U2). Writes run in a transaction that
// is always rolled back, so every measure finds the same rows; reads go through the same services
// the server builds (servicesFor).
const admin = adminSql();
const appServer = appServerSql();

const WARMUPS = 10;
const MEASURES = 100;
const SLOW = 900_000;

let volume: OwnershipVolume;
/** A purchase of 24 installments and a series of 36 occurrences waiting for Pessoa 2 (BR5.2). */
let purchaseInstallment: string;
let seriesOccurrence: string;

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1]!;
}

async function measure(work: () => Promise<number | void>): Promise<number[]> {
  for (let run = 0; run < WARMUPS; run += 1) await work();
  const samples: number[] = [];
  for (let run = 0; run < MEASURES; run += 1) {
    const started = performance.now();
    const own = await work();
    samples.push(typeof own === "number" ? own : performance.now() - started);
  }
  return samples;
}

/** Every named p95 below the target, each reported by its name. */
function withinTarget(p95s: Record<string, number>, targetMs: number): void {
  for (const [name, value] of Object.entries(p95s)) {
    expect(value, `${name}: p95 ${value.toFixed(1)} ms`).toBeLessThan(targetMs);
  }
}

class Rollback extends Error {
  constructor(readonly value: number) {
    super("rollback");
  }
}

type Services = ReturnType<typeof servicesFor>;
type Tx = Parameters<Parameters<typeof withPersonTransaction>[1]>[0];

/** Runs `work` as the member and always rolls back; answers how long `work` took. */
async function rolledBack(
  member: SplitMember,
  work: (services: Services, tx: Tx) => Promise<void>,
  before?: (tx: Tx) => Promise<void>,
): Promise<number> {
  try {
    await withPersonTransaction(member.person, async (tx) => {
      await before?.(tx);
      const started = performance.now();
      await work(servicesFor(tx, member.person.id), tx);
      throw new Rollback(performance.now() - started);
    });
  } catch (error) {
    if (error instanceof Rollback) return error.value;
    throw error;
  }
  throw new Error("the transaction was not rolled back");
}

/** Reads as the member, in a transaction that commits (nothing is written). */
function read<T>(member: SplitMember, work: (services: Services) => Promise<T>): Promise<T> {
  return withPersonTransaction(member.person, (tx) => work(servicesFor(tx, member.person.id)));
}

/** Makes rows wait for `owner` through the restricted path (the generator's way). */
function makePending(sqlAdmin: Sql, table: string, where: string, owner: string) {
  return sqlAdmin.begin(async (tx) => {
    await tx`select set_config('app.ledger_confirmation_write', 'on', true)`;
    await tx.unsafe(
      `update app.${table} set ownership = 'member', owner_membership_id = $1,
              confirmation_status = 'pending', confirmation_answered_at = null where ${where}`,
      [owner],
    );
  });
}

beforeAll(async () => {
  volume = await arrangeOwnershipVolume(appServer, admin);
  const casa = volume.casas[0]!;
  const [ana, , pessoa2] = casa.members as [SplitMember, SplitMember, SplitMember];
  const cardId = await arrangeCard(appServer, ana.person, { closingDay: 5 });
  const purchaseId = await arrangePurchase(appServer, ana.person, {
    organizerId: casa.organizerId,
    authorMembershipId: ana.membershipId,
    categoryId: casa.categoryId,
    cardId,
    closingDay: 5,
    totalAmountCents: 240_024,
    installmentCount: 24,
    purchasedOn: `${shiftMonth(volume.month, -3)}-02`,
  });
  await makePending(admin, "installment_purchase", `id = '${purchaseId}'`, pessoa2.membershipId);
  await makePending(
    admin,
    "transaction",
    `installment_purchase_id = '${purchaseId}'`,
    pessoa2.membershipId,
  );
  const seriesId = await arrangeSeries(admin, {
    organizerId: casa.organizerId,
    authorMembershipId: ana.membershipId,
    categoryId: casa.categoryId,
    // The start month counts as written (last_materialized_month), so 36 occurrences follow it.
    startMonth: shiftMonth(volume.first, -1),
    amountCents: 360_036,
  });
  await admin`update app.recurring_series set ownership = 'split' where id = ${seriesId}`;
  await asPerson(
    appServer,
    ana.person.id,
    (tx) => tx`select app.ensure_series_month(${casa.organizerId}::uuid, ${volume.month})`,
  );
  await makePending(admin, "recurring_series", `id = '${seriesId}'`, pessoa2.membershipId);
  await makePending(
    admin,
    "transaction",
    `recurring_series_id = '${seriesId}'`,
    pessoa2.membershipId,
  );
  const [installment] = await admin<{ id: string }[]>`
    select id from app.transaction
    where installment_purchase_id = ${purchaseId} and installment_number = 1`;
  const [occurrence] = await admin<{ id: string; count: number }[]>`
    select (array_agg(id order by occurrence_month))[1] as id, count(*)::int as count
    from app.transaction where recurring_series_id = ${seriesId}`;
  expect(occurrence!.count).toBe(36);
  purchaseInstallment = installment!.id;
  seriesOccurrence = occurrence!.id;
}, SLOW);

afterAll(async () => {
  if (volume) await dropOwnershipVolume(admin, volume);
  await closeDatabase();
}, SLOW);

describe("server targets of U3 (NFR1.19 to NFR1.24, NFR1.26)", () => {
  it(
    "listMonthExpenses (a page of 50, with the marks): p95 up to 300 ms (NFR1.19)",
    async () => {
      const casa = volume.casas[0]!;
      const samples = await measure(async () => {
        const page = await read(casa.members[3]!, (s) =>
          s.ledger.listMonthExpenses(casa.organizerId, volume.month, { limit: 50 }),
        );
        expect(page.ok && page.value.items.length).toBe(50);
      });
      expect(p95(samples)).toBeLessThan(300);
    },
    SLOW,
  );

  it(
    "record Só de [nome], edit a confirmed one (reconfirmation) and change de quem é: p95 up to 300 ms each (NFR1.20)",
    async () => {
      const casa = volume.casas[0]!;
      const [ana, rafa, , , editor] = casa.members as SplitMember[];
      const [confirmed] = await admin<
        { id: string; category: string; occurred: string; owner: string }[]
      >`select id, category_id as category, to_char(occurred_on, 'YYYY-MM-DD') as occurred,
               owner_membership_id as owner
        from app.transaction
        where organizer_id = ${casa.organizerId} and confirmation_status = 'confirmed'
          and owner_membership_id <> ${editor!.membershipId} and recurring_series_id is null
          and installment_purchase_id is null
        limit 1`;
      const [split] = await admin<{ id: string }[]>`
        select id from app.transaction
        where organizer_id = ${casa.organizerId} and ownership = 'split'
          and recurring_series_id is null and installment_purchase_id is null limit 1`;
      const named = { ownership: "member", ownerMembershipId: rafa!.membershipId };

      const record = await measure(() =>
        rolledBack(ana!, async (s) => {
          const result = await recordTransaction(
            {
              organizerId: casa.organizerId,
              amountCents: 12_345,
              categoryId: casa.categoryId,
              idempotencyKey: randomUUID(),
              ownership: named,
            },
            s.ledgerDeps,
          );
          expect(result).toMatchObject({
            ok: true,
            value: { ownership: { confirmation: "pending" } },
          });
        }),
      );
      const edit = await measure(() =>
        rolledBack(editor!, async (s) => {
          const result = await editTransaction(
            {
              organizerId: casa.organizerId,
              transactionId: confirmed!.id,
              amountCents: 54_321,
              categoryId: confirmed!.category,
              occurredOn: confirmed!.occurred,
              description: null,
            },
            s.ledgerDeps,
          );
          expect(result).toMatchObject({
            ok: true,
            value: { ownership: { confirmation: "pending" } },
          });
        }),
      );
      const change = await measure(() =>
        rolledBack(ana!, async (s) => {
          const result = await changeOwnership(
            { organizerId: casa.organizerId, transactionId: split!.id, ownership: named },
            s.ledgerDeps,
          );
          expect(result.ok).toBe(true);
        }),
      );
      withinTarget({ record: p95(record), edit: p95(edit), change: p95(change) }, 300);
    },
    SLOW,
  );

  it(
    "Confirmar on a single expense, a purchase of 24 installments and a series of 36 occurrences: p95 up to 300 ms each (NFR1.21)",
    async () => {
      const casa = volume.casas[0]!;
      const [single] = await admin<{ id: string; owner: string }[]>`
        select id, owner_membership_id as owner from app.transaction
        where organizer_id = ${casa.organizerId} and confirmation_status = 'pending'
          and recurring_series_id is null and installment_purchase_id is null limit 1`;
      const ownerOf = (membershipId: string) =>
        casa.members.find((m) => m.membershipId === membershipId)!;
      // The revision the screen would show (NFR3.16): an occurrence carries its series' revision,
      // which the arrangement's change of "de quem é" on the series raised.
      const answer = async (member: SplitMember, transactionId: string, rows: number) => {
        const [row] = await admin<{ revision: number }[]>`
          select confirmation_revision as revision from app.transaction where id = ${transactionId}`;
        return measure(() =>
          rolledBack(member, async (s) => {
            const result = await answerConfirmation(
              {
                organizerId: casa.organizerId,
                transactionId,
                answer: "confirmed",
                revision: row!.revision,
              },
              s.ledgerDeps,
            );
            if (!result.ok) throw new Error(`answer refused: ${JSON.stringify(result.error)}`);
            expect(result.value.answered).toBe(rows);
          }),
        );
      };
      const pessoa2 = casa.members[2]!;
      const samples = {
        single: p95(await answer(ownerOf(single!.owner), single!.id, 1)),
        purchase: p95(await answer(pessoa2, purchaseInstallment, 25)),
        series: p95(await answer(pessoa2, seriesOccurrence, 37)),
      };
      withinTarget(samples, 300);
    },
    SLOW,
  );

  it(
    "listMyPendingConfirmations and listMyRefusedExpenses over the 10 organizers: p95 up to 300 ms each (NFR1.22)",
    async () => {
      // By the generator (support/ownership-volume.ts), the pending wait for Pessoas 2, 3, 6, 7
      // and 8 in each organizer, and the refused were launched by Pessoas 0 and 5.
      const named = volume.people[2]!;
      const author = volume.people[0]!;
      const pending = await measure(async () => {
        const answer = await read(named, (s) => s.ledger.listMyPendingConfirmations());
        expect(answer.ok && answer.value.length).toBeGreaterThanOrEqual(10);
      });
      const refused = await measure(async () => {
        const answer = await read(author, (s) => s.ledger.listMyRefusedExpenses());
        expect(answer.ok && answer.value.length).toBeGreaterThanOrEqual(10);
      });
      withinTarget({ pending: p95(pending), refused: p95(refused) }, 300);
    },
    SLOW,
  );

  it(
    "getMyShareInputs of 12 months over the 10 organizers: p95 up to 400 ms (NFR1.23)",
    async () => {
      const reader = volume.people[2]!;
      const from = shiftMonth(volume.month, -11);
      const ids = volume.casas.map((c) => c.organizerId);
      // The sums cover every expense of the 10 organizers in the 12 months (NFR1.23).
      const [total] = await admin<{ cents: string }[]>`
        select sum(amount_cents)::text as cents from app.transaction
        where organizer_id = any(${ids}::uuid[]) and kind = 'expense'
          and occurred_on >= ${`${from}-01`}::date
          and occurred_on < (${`${volume.month}-01`}::date + interval '1 month')`;
      const samples = await measure(async () => {
        const answer = await read(reader, (s) => s.ledger.getMyShareInputs(from, volume.month));
        if (!answer.ok) throw new Error(JSON.stringify(answer.error));
        const shared = answer.value.filter((r) => ids.includes(r.organizerId));
        expect(String(shared.reduce((sum, r) => sum + r.amountCents, 0))).toBe(total!.cents);
      });
      expect(p95(samples)).toBeLessThan(400);
    },
    SLOW,
  );

  it(
    "the Ledger's reaction to the exit adds up to 300 ms to the exit (NFR1.24)",
    async () => {
      const casa = volume.casas[0]!;
      const leaving = casa.members[1]!;
      const samples = await measure(() =>
        rolledBack(
          leaving,
          async (s) => {
            await s.transactions.refusePendingOnExit(leaving.membershipId);
          },
          async (tx) => {
            await tx.execute(sql`select app.end_membership(${leaving.membershipId}::uuid, 'left')`);
            await tx.execute(
              sql`select app.freeze_split_on_exit(${leaving.membershipId}::uuid, 'left')`,
            );
          },
        ),
      );
      expect(p95(samples)).toBeLessThan(300);
    },
    SLOW,
  );

  it(
    "app.month_split with the filter ownership = 'split': p95 up to 400 ms (NFR1.26)",
    async () => {
      const casa = volume.casas[0]!;
      const reader = casa.members[3]!;
      const samples = await measure(async () => {
        const [row] = await asPerson(
          appServer,
          reader.person.id,
          (tx) => tx<{ members: number }[]>`
            select jsonb_array_length(s->'members') as members
            from app.month_split(${casa.organizerId}::uuid, ${volume.month}) as s`,
        );
        expect(row!.members).toBe(10);
      });
      expect(p95(samples)).toBeLessThan(400);
    },
    SLOW,
  );
});
