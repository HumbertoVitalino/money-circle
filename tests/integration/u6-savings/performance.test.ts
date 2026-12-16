import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDatabase } from "@/platform/db/client";
import { type PersonSession, withPersonTransaction } from "@/platform/db/person-transaction";
import { createSavingsPort } from "@/savings/application/savings-port";
import type { SavingsPortV1 } from "@/savings/contracts/savings-port.v1";
import { createSavingsRepository } from "@/savings/infrastructure/savings-repository";
import { adminSql, createAuthUser } from "../support/db";
import { todaySp } from "../support/cards";
import { vacuumAnalyze } from "../support/income-split";
import {
  arrangeSavingsVolume,
  dropSavingsVolume,
  type SavingsVolume,
} from "../support/savings-volume";

// Intent 261206, U6: the server targets of performance-requirements (NFR1.58, NFR1.59, NFR1.64)
// against the local Supabase, with the U6 reference volume (20 boxes, 36 months, 30 movements a
// month, and the background people). As in U1 to U5: after VACUUM ANALYZE, 10 warm-up runs, then
// 100 measures, the p95 as the 95th smallest; every measure opens the person's transaction and
// builds the port as the server does. The p95 of each measure is printed to the CI report.
const admin = adminSql();

const WARMUPS = 10;
const MEASURES = 100;
const SLOW = 1_800_000;
/** NFR1.64: the box of the history walk, with 1.080 movements (30 a month over 36 months). */
const LONG_HISTORY = 1_080;

let volume: SavingsVolume;
let ana: PersonSession;
let today: string;
let longBoxId: string;
const report: Record<string, string> = {};

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * 0.95) - 1]!;
}

async function measure(
  name: string,
  work: (run: number) => Promise<void>,
  before?: (run: number) => Promise<void>,
): Promise<number> {
  for (let run = 0; run < WARMUPS; run += 1) {
    await before?.(run);
    await work(run);
  }
  const samples: number[] = [];
  for (let run = 0; run < MEASURES; run += 1) {
    await before?.(WARMUPS + run);
    const started = performance.now();
    await work(WARMUPS + run);
    samples.push(performance.now() - started);
  }
  const value = p95(samples);
  report[name] = `${value.toFixed(1)} ms`;
  return value;
}

function as<T>(session: PersonSession, work: (port: SavingsPortV1) => Promise<T>): Promise<T> {
  return withPersonTransaction(session, (tx) =>
    work(createSavingsPort({ repository: createSavingsRepository(tx) })),
  );
}

function okValue<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}

beforeAll(async () => {
  const person = await createAuthUser("u6vol", "Ana");
  volume = await arrangeSavingsVolume(admin, person);
  ana = volume.person;
  today = await todaySp(admin);
  const [box] = await admin<{ id: string }[]>`
    insert into app.savings_box (person_id, name, current_value_cents)
    values (${person.id}, 'Histórico longo', 1000000000) returning id`;
  longBoxId = box!.id;
  await admin`
    insert into app.savings_movement (box_id, person_id, kind, amount_cents, occurred_on, month,
                                      idempotency_key)
    select ${longBoxId}, ${person.id}, 'invest', 100, d.day,
           date_trunc('month', d.day::timestamp)::date, 'long-' || g
    from generate_series(1, ${LONG_HISTORY}) as g
    cross join lateral (
      select least(${`${volume.first}-01`}::date + (g / 30) * 30 + (g % 28),
                   (now() at time zone 'America/Sao_Paulo')::date) as day
    ) d`;
  await vacuumAnalyze(admin, ["app.savings_box", "app.savings_movement"]);
}, SLOW);

afterAll(async () => {
  console.info(`U6 performance (p95 of ${MEASURES}):\n${JSON.stringify(report, null, 2)}`);
  if (volume) await dropSavingsVolume(admin, volume);
  await closeDatabase();
}, SLOW);

describe("the volume of U6", () => {
  it("has her 20 boxes with 30 movements a month, and the background people", async () => {
    const [row] = await admin<{ boxes: number; movements: number; background: number }[]>`
      select
        (select count(*)::int from app.savings_box
          where person_id = ${ana.personId} and name like 'Caixinha %') as boxes,
        (select count(*)::int from app.savings_movement m join app.savings_box b on b.id = m.box_id
          where m.person_id = ${ana.personId} and b.name like 'Caixinha %') as movements,
        (select count(*)::int from app.savings_movement m join app.user_profile p
          on p.person_id = m.person_id where p.email like ${`${volume.tag}-fundo-%`}) as background`;
    expect(row!.boxes).toBe(20);
    expect(row!.movements).toBe(36 * 30);
    expect(row!.background).toBeGreaterThan(50_000);
  });
});

describe("server targets of U6 (NFR1.58, NFR1.59)", () => {
  it(
    "getMonthlyMovements over 36 months: one query, p95 up to 100 ms (NFR1.58)",
    async () => {
      const value = await measure("getMonthlyMovements (36 months)", async () => {
        const months = okValue(
          await as(ana, (p) => p.getMonthlyMovements(volume.first, volume.month)),
        );
        expect(months).toHaveLength(36);
      });
      expect(value, `p95 ${value.toFixed(1)} ms`).toBeLessThan(100);
    },
    SLOW,
  );

  it(
    "invest, redeem and delete a movement, each with the invalidation mark: p95 up to 300 ms (NFR1.59)",
    async () => {
      const boxId = volume.boxIds[1]!;
      const created: string[] = [];
      const invest = await measure("invest", async () => {
        okValue(
          await as(ana, (p) =>
            p.invest(boxId, { amountCents: 100, occurredOn: today, idempotencyKey: randomUUID() }),
          ),
        );
      });
      const redeem = await measure("redeem", async () => {
        okValue(
          await as(ana, (p) =>
            p.redeem(boxId, { amountCents: 50, occurredOn: today, idempotencyKey: randomUUID() }),
          ),
        );
      });
      const deletion = await measure(
        "deleteMovement",
        async (run) => {
          okValue(await as(ana, (p) => p.deleteMovement(created[run]!)));
        },
        async (run) => {
          const key = `perf-delete-${run}-${randomUUID()}`;
          okValue(
            await as(ana, (p) =>
              p.invest(boxId, { amountCents: 10, occurredOn: today, idempotencyKey: key }),
            ),
          );
          const [row] = await admin<{ id: string }[]>`
            select id from app.savings_movement where person_id = ${ana.personId}
              and idempotency_key = ${key}`;
          created[run] = row!.id;
        },
      );
      expect(invest, `invest: p95 ${invest.toFixed(1)} ms`).toBeLessThan(300);
      expect(redeem, `redeem: p95 ${redeem.toFixed(1)} ms`).toBeLessThan(300);
      expect(deletion, `deleteMovement: p95 ${deletion.toFixed(1)} ms`).toBeLessThan(300);
    },
    SLOW,
  );

  it(
    "create, rename, update the value, archive and restore: p95 up to 300 ms each (NFR1.59)",
    async () => {
      // The limit of 100 boxes counts the archived ones (NFR2.39): before each creation, the box
      // of the previous run is deleted by the migration owner, so she never has more than 22.
      const dropMeasured = async () => {
        await admin`delete from app.savings_box
                    where person_id = ${ana.personId} and name like 'Medida%'`;
      };
      const create = await measure(
        "createBox",
        async (run) => {
          okValue(await as(ana, (p) => p.createBox(`Medida ${run}`, 1_000)));
        },
        dropMeasured,
      );
      await dropMeasured();
      const boxId = okValue(await as(ana, (p) => p.createBox("Medida", 0))).boxId;
      const rename = await measure("renameBox", async (run) => {
        okValue(await as(ana, (p) => p.renameBox(boxId, `Medida ${run}`)));
      });
      const update = await measure("updateValue", async (run) => {
        okValue(await as(ana, (p) => p.updateValue(boxId, run % 2 === 0 ? 1_000 : 0)));
      });
      // The last run (109) leaves it at zero, which archiving needs (BR1.8).
      const archive = await measure(
        "archiveBox",
        async () => {
          okValue(await as(ana, (p) => p.archiveBox(boxId)));
        },
        async () => {
          await admin`update app.savings_box set archived_at = null where id = ${boxId}`;
        },
      );
      const restore = await measure(
        "restoreBox",
        async () => {
          okValue(await as(ana, (p) => p.restoreBox(boxId)));
        },
        async () => {
          await admin`update app.savings_box set archived_at = now() where id = ${boxId}`;
        },
      );
      await dropMeasured();
      for (const [name, value] of Object.entries({ create, rename, update, archive, restore })) {
        expect(value, `${name}: p95 ${value.toFixed(1)} ms`).toBeLessThan(300);
      }
    },
    SLOW,
  );

  it(
    "the history of a box with 1.080 movements: pages of 50, no repetition nor gap, p95 up to 300 ms (NFR1.64)",
    async () => {
      const seen = new Set<string>();
      let cursor: string | undefined;
      let pages = 0;
      do {
        const page = okValue(await as(ana, (p) => p.listBoxMovements(longBoxId, cursor)));
        expect(page.items.length).toBeLessThanOrEqual(50);
        for (const item of page.items) seen.add(item.movementId);
        pages += 1;
        cursor = page.nextCursor ?? undefined;
      } while (cursor);
      expect(seen.size).toBe(LONG_HISTORY);
      expect(pages).toBe(Math.ceil(LONG_HISTORY / 50));
      const value = await measure("listBoxMovements (first page)", async () => {
        const page = okValue(await as(ana, (p) => p.listBoxMovements(longBoxId)));
        expect(page.items).toHaveLength(50);
      });
      expect(value, `p95 ${value.toFixed(1)} ms`).toBeLessThan(300);
    },
    SLOW,
  );
});
