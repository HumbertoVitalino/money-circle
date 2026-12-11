import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createBenefitsPort } from "@/benefits/application/benefits-port";
import { createBenefitRepository } from "@/benefits/infrastructure/benefit-repository";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { adminSql, appServerSql } from "../support/db";
import { arrangeNamedPerson, type NamedPerson } from "../support/organizers";
import { createBenefitAs } from "../support/benefits";

// Intent 261206, U7 (NFR1.72, BR1.5): 120 recharges of one benefit come in 3 pages of 50, 50 and
// 20, newest first by date and id, with no recharge twice and none missing. The volume is written
// by the migration owner (`admin`), as the test instructions say.
const admin = adminSql();
const appServer = appServerSql();

let ana: NamedPerson;
let vr: string;

afterAll(async () => {
  await closeDatabase();
});

beforeAll(async () => {
  ana = await arrangeNamedPerson(appServer, admin, "r", "Ana");
  vr = await createBenefitAs(appServer, ana.id, "vr");
  // Two recharges per day for 60 days, so the order by id inside a day is exercised too.
  await admin`
    insert into app.benefit_recharge (benefit_id, person_id, amount_cents, recharged_on,
                                      idempotency_key)
    select ${vr}, ${ana.id}, 1000 + g,
           ((now() at time zone 'America/Sao_Paulo')::date - (g / 2)),
           'volume-' || g
    from generate_series(0, 119) g`;
});

describe("the history of recharges by pages (NFR1.72)", () => {
  it("120 recharges in 3 pages, newest first, without repeats or gaps", async () => {
    const page = (cursor?: string) =>
      withPersonTransaction(ana, (tx) =>
        createBenefitsPort({ repository: createBenefitRepository(tx) }).listRecharges(vr, cursor),
      );
    const seen: { rechargeId: string; rechargedOn: string }[] = [];
    const sizes: number[] = [];
    let cursor: string | undefined;
    for (let i = 0; i < 4; i += 1) {
      const result = await page(cursor);
      if (!result.ok) throw new Error(result.error.reason);
      sizes.push(result.value.items.length);
      seen.push(...result.value.items);
      if (!result.value.nextCursor) break;
      cursor = result.value.nextCursor;
    }
    expect(sizes).toEqual([50, 50, 20]);
    expect(new Set(seen.map((r) => r.rechargeId)).size).toBe(120);
    const order = seen.map((r) => `${r.rechargedOn}_${r.rechargeId}`);
    expect(order).toEqual([...order].sort().reverse());
  });

  it("the balance is the sum of the recharges up to today", async () => {
    const result = await withPersonTransaction(ana, (tx) =>
      createBenefitsPort({ repository: createBenefitRepository(tx) }).listBenefits(),
    );
    const expected = Array.from({ length: 120 }, (_, g) => 1000 + g).reduce((a, b) => a + b, 0);
    expect(result.ok && result.value[0]?.balanceCents).toBe(expected);
  });
});
