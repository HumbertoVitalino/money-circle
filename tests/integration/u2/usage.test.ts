import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { quickRecordOrder } from "@/categories/domain/quick-record-order";
import { createCategoryRepository } from "@/categories/infrastructure/category-repository";
import {
  buildUsageQuery,
  createTransactionRepository,
} from "@/ledger/infrastructure/transaction-repository";
import { closeDatabase } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import {
  adminSql,
  appServerSql,
  arrangePersonalSpace,
  createAuthUser,
  type PersonalSpace,
  type TestPerson,
} from "../support/db";

// BR7.2, NFR1.5, NFR10.5: the usage count of the caller. Ana has 10.000 transactions in her
// organizer; Caio, a member of it, and Ana's other organizer have their own, which never count.
const admin = adminSql();
const appServer = appServerSql();

let ana: TestPerson;
let space: PersonalSpace;
let caioMembershipId: string;
let sharedId: string;
let anaSharedMembershipId: string;
const marketId = randomUUID();
const petId = randomUUID();

async function seed(input: {
  organizerId: string;
  categoryId: string;
  membershipId: string;
  count: number;
}) {
  await admin`
    insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                 author_membership_id, idempotency_key)
    select ${input.organizerId}, 'expense', 100 + g, ${input.categoryId},
           date '2024-01-01' + (g % 900), ${input.membershipId}, gen_random_uuid()
    from generate_series(1, ${input.count}::int) as g`;
}

beforeAll(async () => {
  ana = await createAuthUser("a", "Ana");
  const caio = await createAuthUser("c", "Caio");
  space = await arrangePersonalSpace(appServer, ana);
  await arrangePersonalSpace(appServer, caio);
  await admin`insert into app.category (id, organizer_id, name, kind, sort_order)
              values (${marketId}, ${space.organizerId}, 'Mercado', 'expense', 1),
                     (${petId}, ${space.organizerId}, 'Pet', 'expense', 2)`;
  caioMembershipId = randomUUID();
  await admin`insert into app.membership (id, organizer_id, person_id, role, status)
              values (${caioMembershipId}, ${space.organizerId}, ${caio.id}, 'member', 'active')`;

  sharedId = randomUUID();
  anaSharedMembershipId = randomUUID();
  const sharedCategoryId = randomUUID();
  await admin`insert into app.organizer (id, name, kind) values (${sharedId}, 'Casa', 'shared')`;
  await admin`insert into app.membership (id, organizer_id, person_id, role, status)
              values (${anaSharedMembershipId}, ${sharedId}, ${ana.id}, 'owner', 'active')`;
  await admin`insert into app.category (id, organizer_id, name, kind, sort_order)
              values (${sharedCategoryId}, ${sharedId}, 'Mercado', 'expense', 0)`;

  // 10.000 of Ana in the organizer (9.999 seeded plus the arranged one on "Alimentação").
  const mine = { organizerId: space.organizerId, membershipId: space.membershipId };
  await seed({ ...mine, categoryId: marketId, count: 6_999 });
  await seed({ ...mine, categoryId: petId, count: 3_000 });
  await seed({
    organizerId: space.organizerId,
    membershipId: caioMembershipId,
    categoryId: petId,
    count: 8_000,
  });
  await seed({
    organizerId: sharedId,
    membershipId: anaSharedMembershipId,
    categoryId: sharedCategoryId,
    count: 8_000,
  });
  await admin.unsafe("vacuum analyze app.transaction");
}, 120_000);

afterAll(async () => {
  await closeDatabase();
});

const usageOf = (membershipId: string, kind: "expense" | "income" = "expense") =>
  withPersonTransaction(ana.id, (tx) =>
    createTransactionRepository(tx).countByCategory({
      organizerId: space.organizerId,
      authorMembershipId: membershipId,
      kind,
    }),
  );

describe("countByCategory (BR7.2)", () => {
  it("counts only the given membership, organizer and kind, over the whole history", async () => {
    const usage = await usageOf(space.membershipId);
    expect(Object.fromEntries(usage.map((u) => [u.categoryId, u.uses]))).toEqual({
      [space.expenseCategoryId]: 1,
      [marketId]: 6_999,
      [petId]: 3_000,
    });
    expect(await usageOf(space.membershipId, "income")).toEqual([]);
    // A membership of another organizer finds nothing in this one.
    expect(await usageOf(anaSharedMembershipId)).toEqual([]);
  });

  it("does not change with the transactions of another member (NFR10.5)", async () => {
    const before = await usageOf(space.membershipId);
    await seed({
      organizerId: space.organizerId,
      membershipId: caioMembershipId,
      categoryId: marketId,
      count: 5,
    });
    const after = await usageOf(space.membershipId);
    const sorted = (rows: typeof before) =>
      [...rows].sort((a, b) => a.categoryId.localeCompare(b.categoryId));
    expect(sorted(after)).toEqual(sorted(before));
    await admin.unsafe("vacuum analyze app.transaction");
  });

  it("is answered by the usage index with 10.000 transactions (NFR10.5)", async () => {
    const plan = await withPersonTransaction(ana.id, async (tx) => {
      const query = buildUsageQuery(tx, {
        organizerId: space.organizerId,
        authorMembershipId: space.membershipId,
        kind: "expense",
      }).toSQL();
      // Inlines the parameters for EXPLAIN (test-only, trusted values).
      const text = query.sql.replace(
        /\$(\d+)/g,
        (_, index: string) => `'${String(query.params[Number(index) - 1])}'`,
      );
      return JSON.stringify(await tx.execute(sql.raw(`explain (format json) ${text}`)));
    });
    expect(plan).toContain("transaction_category_usage_idx");
    expect(plan).not.toContain('"Seq Scan"');
  });

  it("counts and orders within 300 ms on the server (NFR1.5)", async () => {
    const order = async () => {
      const categories = await withPersonTransaction(ana.id, (tx) =>
        createCategoryRepository(tx).listActive(space.organizerId, "expense"),
      );
      return quickRecordOrder(categories, await usageOf(space.membershipId));
    };
    await order(); // warm the connection and the plan cache
    const timings: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const started = performance.now();
      const ordered = await order();
      timings.push(performance.now() - started);
      expect(ordered.map((c) => c.name)).toEqual(["Mercado", "Pet", "Alimentação"]);
    }
    timings.sort((x, y) => x - y);
    expect(timings[2]).toBeLessThan(300);
  });
});
