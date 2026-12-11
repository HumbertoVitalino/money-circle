import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { servicesFor } from "@/app/_server/use-cases";
import { createBenefitsPort } from "@/benefits/application/benefits-port";
import type { BenefitsPortV1 } from "@/benefits/contracts/benefits-port.v1";
import { createBenefitRepository } from "@/benefits/infrastructure/benefit-repository";
import { recordTransaction } from "@/ledger/application/record-transaction";
import { closeDatabase } from "@/platform/db/client";
import { type PersonSession, withPersonTransaction } from "@/platform/db/person-transaction";
import {
  arrangeBenefitsVolume,
  type BenefitsVolume,
  dropBenefitsVolume,
} from "../support/benefits-volume";
import { todaySp } from "../support/cards";
import { adminSql, createAuthUser } from "../support/db";

// Intent 261206, U7: the server targets of the performance requirements of U7 (NFR1.65, NFR1.67,
// NFR1.68) against the local Supabase, with the U7 reference volume (support/benefits-volume.ts).
// As performance-design.md decides for NFR1.65 (and so for every measure here): after VACUUM
// ANALYZE, 3 warm-up runs, then 30 measures, the p95 as the 29th smallest; every measure opens the
// person's transaction and builds the port as the server does. The p95 of each measure is printed
// to the CI report.
const admin = adminSql();

const WARMUPS = 3;
const MEASURES = 30;
const SLOW = 1_800_000;
const AUTHOR = { ownership: "author", ownerMembershipId: null };

let volume: BenefitsVolume;
let ana: PersonSession;
let today: string;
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

function as<T>(session: PersonSession, work: (port: BenefitsPortV1) => Promise<T>): Promise<T> {
  return withPersonTransaction(session, (tx) =>
    work(createBenefitsPort({ repository: createBenefitRepository(tx) })),
  );
}

function okValue<T>(result: { ok: true; value: T } | { ok: false; error: unknown }): T {
  if (!result.ok) throw new Error(JSON.stringify(result.error));
  return result.value;
}

beforeAll(async () => {
  const person = await createAuthUser("u7vol", "Ana");
  volume = await arrangeBenefitsVolume(admin, person);
  ana = volume.person;
  today = await todaySp(admin);
}, SLOW);

afterAll(async () => {
  console.info(`U7 performance (p95 of ${MEASURES}):\n${JSON.stringify(report, null, 2)}`);
  if (volume) await dropBenefitsVolume(admin, volume);
  await closeDatabase();
}, SLOW);

describe("server targets of U7 (NFR1.65)", () => {
  it(
    "listBenefits, with the balance of each over 36 months: p95 up to 100 ms",
    async () => {
      const value = await measure("listBenefits", async () => {
        const benefits = okValue(await as(ana, (p) => p.listBenefits()));
        expect(benefits.filter((b) => !b.archived)).toHaveLength(2);
      });
      expect(value, `p95 ${value.toFixed(1)} ms`).toBeLessThan(100);
    },
    SLOW,
  );

  it(
    "getUsage of the current month: p95 up to 100 ms",
    async () => {
      const value = await measure("getUsage", async () => {
        const rows = okValue(await as(ana, (p) => p.getUsage(volume.vrId, volume.month)));
        expect(rows.length).toBeGreaterThan(0);
      });
      expect(value, `p95 ${value.toFixed(1)} ms`).toBeLessThan(100);
    },
    SLOW,
  );
});

describe("server targets of U7 (NFR1.67)", () => {
  it(
    "recharge and delete a recharge: p95 up to 300 ms each",
    async () => {
      const created: string[] = [];
      const recharge = await measure("recharge", async () => {
        okValue(
          await as(ana, (p) =>
            p.recharge(volume.vrId, {
              amountCents: 100,
              rechargedOn: today,
              idempotencyKey: randomUUID(),
            }),
          ),
        );
      });
      const deletion = await measure(
        "deleteRecharge",
        async (run) => {
          okValue(await as(ana, (p) => p.deleteRecharge(created[run]!)));
        },
        async (run) => {
          const done = okValue(
            await as(ana, (p) =>
              p.recharge(volume.vrId, {
                amountCents: 10,
                rechargedOn: today,
                idempotencyKey: `perf-delete-${run}-${randomUUID()}`,
              }),
            ),
          );
          created[run] = done.rechargeId;
        },
      );
      expect(recharge, `recharge: p95 ${recharge.toFixed(1)} ms`).toBeLessThan(300);
      expect(deletion, `deleteRecharge: p95 ${deletion.toFixed(1)} ms`).toBeLessThan(300);
    },
    SLOW,
  );

  it(
    "create, rename, archive and restore a benefit: p95 up to 300 ms each",
    async () => {
      // BR1.1: one active benefit of each kind. Her VA of the volume is archived by the migration
      // owner for this test, and the benefit of the previous run deleted before each creation.
      await admin`update app.benefit set archived_at = now() where id = ${volume.vaId}`;
      const dropMeasured = async () => {
        await admin`delete from app.benefit
                    where person_id = ${ana.personId} and name like 'Medida%'`;
      };
      try {
        const create = await measure(
          "createBenefit",
          async (run) => {
            okValue(await as(ana, (p) => p.createBenefit("va", `Medida ${run}`)));
          },
          dropMeasured,
        );
        await dropMeasured();
        const benefitId = okValue(await as(ana, (p) => p.createBenefit("va", "Medida"))).benefitId;
        const rename = await measure("renameBenefit", async (run) => {
          okValue(await as(ana, (p) => p.renameBenefit(benefitId, `Medida ${run}`)));
        });
        const archive = await measure(
          "archiveBenefit",
          async () => {
            okValue(await as(ana, (p) => p.archiveBenefit(benefitId)));
          },
          async () => {
            await admin`update app.benefit set archived_at = null where id = ${benefitId}`;
          },
        );
        const restore = await measure(
          "restoreBenefit",
          async () => {
            okValue(await as(ana, (p) => p.restoreBenefit(benefitId)));
          },
          async () => {
            await admin`update app.benefit set archived_at = now() where id = ${benefitId}`;
          },
        );
        for (const [name, value] of Object.entries({ create, rename, archive, restore })) {
          expect(value, `${name}: p95 ${value.toFixed(1)} ms`).toBeLessThan(300);
        }
      } finally {
        await dropMeasured();
        await admin`update app.benefit set archived_at = null where id = ${volume.vaId}`;
      }
    },
    SLOW,
  );
});

describe("server targets of U7 (NFR1.68)", () => {
  it(
    "recording an expense paid with a benefit, with the isMyActiveBenefit check: p95 up to 300 ms",
    async () => {
      const recordAs = (paidWithBenefitId: string | null) =>
        withPersonTransaction(ana, async (tx) => {
          const services = servicesFor(tx, ana.personId);
          const result = await recordTransaction(
            {
              organizerId: volume.casas[0]!,
              amountCents: 1_234,
              categoryId: volume.categories[0]!,
              idempotencyKey: randomUUID(),
              ownership: AUTHOR,
              paidWithBenefitId,
            },
            services.ledgerDeps,
          );
          if (!result.ok) throw new Error(JSON.stringify(result.error));
          return result.value;
        });
      const plain = await measure("recordTransaction (Conta ou cartão)", async () => {
        expect((await recordAs(null)).paidWithBenefit).toBeNull();
      });
      const paid = await measure("recordTransaction (Pago com VR)", async () => {
        expect((await recordAs(volume.vrId)).paidWithBenefit).toEqual({
          benefitId: volume.vrId,
          kind: "vr",
        });
      });
      expect(plain, `plain: p95 ${plain.toFixed(1)} ms`).toBeLessThan(300);
      expect(paid, `paid: p95 ${paid.toFixed(1)} ms`).toBeLessThan(300);
    },
    SLOW,
  );
});
