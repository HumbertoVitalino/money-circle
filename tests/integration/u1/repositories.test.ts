import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createUserProfileRepository } from "@/account/infrastructure/user-profile-repository";
import { createCategoryRepository } from "@/categories/infrastructure/category-repository";
import {
  buildListBetweenQuery,
  createTransactionRepository,
  type ListPosition,
  type TransactionRecord,
} from "@/ledger/infrastructure/transaction-repository";
import { createMembershipRepository } from "@/organizers/infrastructure/membership-repository";
import { createOrganizerRepository } from "@/organizers/infrastructure/organizer-repository";
import { closeDatabase, createDatabase, type DatabaseHandle } from "@/platform/db/client";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import {
  adminSql,
  appServerSql,
  arrangePersonalSpace,
  createAuthUser,
  type PersonalSpace,
  type TestPerson,
} from "../support/db";

// NFR1.4, NFR3.6, NFR9.4, NFR10.3: the Drizzle repositories against the local Supabase.
const admin = adminSql();
const appServer = appServerSql();
const extraHandles: DatabaseHandle[] = [];

function separateConnection(): DatabaseHandle {
  const handle = createDatabase(process.env.DATABASE_URL ?? "");
  extraHandles.push(handle);
  return handle;
}

afterAll(async () => {
  await Promise.all(extraHandles.map((h) => h.client.end({ timeout: 5 })));
  await closeDatabase();
});

/** Inserts `count` transactions as the migration owner, spread over the given dates. */
async function seedTransactions(space: PersonalSpace, count: number, dates: string[]) {
  await admin`
    insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                 author_membership_id, idempotency_key, created_at)
    select ${space.organizerId}, 'expense', 100 + g, ${space.expenseCategoryId},
           (${dates}::date[])[1 + (g % ${dates.length})],
           ${space.membershipId}, gen_random_uuid(), now() - (g || ' seconds')::interval
    from generate_series(1, ${count}) as g`;
  await admin`analyze app.transaction`;
}

describe("collisions never abort the transaction", () => {
  it("profile: the second insert returns false and the transaction goes on", async () => {
    const person = await createAuthUser("a");
    const result = await withPersonTransaction(person, async (tx) => {
      const profiles = createUserProfileRepository(tx);
      const profile = {
        personId: person.id,
        displayName: "Ana",
        email: person.email,
        activatedAt: new Date(),
      };
      const first = await profiles.insertActivated(profile);
      const second = await profiles.insertActivated(profile);
      const stored = await profiles.findByPersonId(person.id);
      return { first, second, stored };
    });
    expect(result.first).toBe(true);
    expect(result.second).toBe(false);
    expect(result.stored).toMatchObject({
      personId: person.id,
      displayName: "Ana",
      email: person.email,
    });
    expect(result.stored?.activatedAt).toBeInstanceOf(Date);
  });

  it("transaction: a repeated idempotency key returns null and the existing row is readable", async () => {
    const person = await createAuthUser("a");
    const space = await arrangePersonalSpace(appServer, person);
    const key = randomUUID();
    const result = await withPersonTransaction(person, async (tx) => {
      const transactions = createTransactionRepository(tx);
      const input = {
        transactionId: randomUUID(),
        organizerId: space.organizerId,
        kind: "expense" as const,
        amountCents: 5000,
        categoryId: space.expenseCategoryId,
        occurredOn: "2026-11-28",
        authorMembershipId: space.membershipId,
        idempotencyKey: key,
      };
      const first = await transactions.insertIdempotent(input);
      const second = await transactions.insertIdempotent({ ...input, transactionId: randomUUID() });
      const existing = await transactions.findByIdempotencyKey(space.membershipId, key);
      return { first, second, existing };
    });
    expect(result.first).toMatchObject({
      amountCents: 5000,
      occurredOn: "2026-11-28",
      description: null,
    });
    expect(result.second).toBeNull();
    expect(result.existing?.transactionId).toBe(result.first?.transactionId);
  });
});

describe("organizers, memberships and categories", () => {
  it("creates the personal space, reads it back and keeps the last used organizer", async () => {
    const person = await createAuthUser("a");
    const organizerId = randomUUID();
    const result = await withPersonTransaction(person, async (tx) => {
      await createUserProfileRepository(tx).insertActivated({
        personId: person.id,
        displayName: "Ana",
        email: person.email,
        activatedAt: new Date(),
      });
      const organizers = createOrganizerRepository(tx);
      const memberships = createMembershipRepository(tx);
      const categories = createCategoryRepository(tx);
      await organizers.createPersonal({ organizerId, ownerPersonId: person.id, name: "Pessoal" });
      const membershipId = randomUUID();
      await memberships.createOwner({ membershipId, organizerId, personId: person.id });
      await categories.insertDefaults(organizerId, [
        { name: "Mercado", kind: "expense", sortOrder: 1 },
        { name: "Alimentação", kind: "expense", sortOrder: 0 },
      ]);
      const before = await memberships.listActiveUsage(person.id);
      const touched = await memberships.touchLastUsed(organizerId, person.id);
      const touchedOther = await memberships.touchLastUsed(randomUUID(), person.id);
      const after = await memberships.listActiveUsage(person.id);
      const expense = await categories.listActive(organizerId, "expense");
      const names = await categories.findNames(
        organizerId,
        expense.map((c) => c.categoryId),
      );
      return {
        membershipId,
        personal: await organizers.findPersonalOf(person.id),
        list: await organizers.listForPerson(person.id),
        active: await memberships.findActive(organizerId, person.id),
        before,
        touched,
        touchedOther,
        after,
        expense,
        names,
        missing: await categories.findById(randomUUID()),
        noNames: await categories.findNames(organizerId, []),
      };
    });
    expect(result.personal).toEqual({ organizerId, name: "Pessoal", kind: "personal" });
    expect(result.list).toEqual([
      { organizerId, name: "Pessoal", kind: "personal", activeMemberCount: 1 },
    ]);
    expect(result.active).toEqual({
      organizerId,
      membershipId: result.membershipId,
      role: "owner",
      organizerKind: "personal",
    });
    expect(result.before).toEqual([{ organizerId, organizerKind: "personal", lastUsedAt: null }]);
    expect(result.touched).toBe(true);
    expect(result.touchedOther).toBe(false);
    expect(result.after[0]?.lastUsedAt).toBeInstanceOf(Date);
    expect(result.expense.map((c) => c.name)).toEqual(["Alimentação", "Mercado"]);
    expect(result.names).toHaveLength(2);
    expect(result.missing).toBeNull();
    expect(result.noNames).toEqual([]);
  });

  it("does not see another person's category", async () => {
    const owner = await createAuthUser("a");
    const stranger = await createAuthUser("b");
    const space = await arrangePersonalSpace(appServer, owner);
    const seen = await withPersonTransaction(stranger, (tx) =>
      createCategoryRepository(tx).findById(space.expenseCategoryId),
    );
    expect(seen).toBeNull();
  });
});

describe("month list", () => {
  let person: TestPerson;
  let space: PersonalSpace;

  beforeAll(async () => {
    person = await createAuthUser("a");
    space = await arrangePersonalSpace(appServer, person);
    // 10.000 transactions over 40 months, plus 1.000 in November 2026.
    const months = Array.from({ length: 40 }, (_, i) => {
      const date = new Date(Date.UTC(2023, i, 15));
      return date.toISOString().slice(0, 10);
    });
    await seedTransactions(space, 10_000, months);
    const november = Array.from(
      { length: 30 },
      (_, i) => `2026-11-${String(i + 1).padStart(2, "0")}`,
    );
    await seedTransactions(space, 1_000, november);
  }, 120_000);

  async function readPage(position: ListPosition | null): Promise<TransactionRecord[]> {
    return withPersonTransaction(person, (tx) =>
      createTransactionRepository(tx).listBetween({
        organizerId: space.organizerId,
        fromDate: "2026-11-01",
        toDate: "2026-12-01",
        position,
        limit: 50,
      }),
    );
  }

  it("pages the month most recent first, 50 at a time, without gaps or repeats", async () => {
    const seen: TransactionRecord[] = [];
    let position: ListPosition | null = null;
    for (;;) {
      const page = await readPage(position);
      expect(page.length).toBeLessThanOrEqual(50);
      seen.push(...page);
      const last = page.at(-1);
      if (page.length < 50 || !last) break;
      position = {
        occurredOn: last.occurredOn,
        createdAt: last.createdAt,
        transactionId: last.transactionId,
      };
    }
    // 1.000 seeded plus the one arranged for today (when today is in November 2026).
    const [expected] = await admin<{ count: number }[]>`
      select count(*)::int as count from app.transaction
      where organizer_id = ${space.organizerId} and occurred_on >= '2026-11-01' and occurred_on < '2026-12-01'`;
    expect(seen).toHaveLength(expected?.count ?? -1);
    expect(new Set(seen.map((t) => t.transactionId)).size).toBe(seen.length);
    for (let i = 1; i < seen.length; i += 1) {
      const a = seen[i - 1]!;
      const b = seen[i]!;
      const key = (t: TransactionRecord) => [
        t.occurredOn,
        new Date(t.createdAt).getTime(),
        t.transactionId,
      ];
      const [ad, ac, ai] = key(a);
      const [bd, bc, bi] = key(b);
      const ordered = ad! > bd! || (ad === bd && (ac! > bc! || (ac === bc && ai! > bi!)));
      expect(ordered, `row ${i}`).toBe(true);
    }
  });

  it("uses the list index with 10.000 transactions (NFR10.3)", async () => {
    const plan = await withPersonTransaction(person, async (tx) => {
      const query = buildListBetweenQuery(tx, {
        organizerId: space.organizerId,
        fromDate: "2025-01-01",
        toDate: "2025-02-01",
        position: null,
        limit: 51,
      }).toSQL();
      const rows = await tx.execute(
        sql.raw(`explain (format json) ${interpolate(query.sql, query.params)}`),
      );
      return JSON.stringify(rows);
    });
    // Intent 261206, U5 (NFR1.51, Step 6): the month list reads by the counting month.
    expect(plan).toContain("transaction_counting_month_list_idx");
    expect(plan).not.toContain('"Seq Scan"');
  });

  it("reads a page of a month with 1.000 transactions within 300 ms (NFR1.4)", async () => {
    await readPage(null); // warm the connection and the plan cache
    const timings: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      const started = performance.now();
      const page = await readPage(null);
      timings.push(performance.now() - started);
      expect(page).toHaveLength(50);
    }
    timings.sort((x, y) => x - y);
    expect(timings[2]).toBeLessThan(300);
  });
});

describe("concurrency", () => {
  it("two simultaneous activations create a single personal space (NFR3.6)", async () => {
    const person = await createAuthUser("a");
    const activate = (handle: DatabaseHandle, holdMs: number) =>
      withPersonTransaction(
        person,
        async (tx) => {
          const wrote = await createUserProfileRepository(tx).insertActivated({
            personId: person.id,
            displayName: "Ana",
            email: person.email,
            activatedAt: new Date(),
          });
          if (!wrote) return false;
          const organizerId = randomUUID();
          await createOrganizerRepository(tx).createPersonal({
            organizerId,
            ownerPersonId: person.id,
            name: "Pessoal",
          });
          await createMembershipRepository(tx).createOwner({
            membershipId: randomUUID(),
            organizerId,
            personId: person.id,
          });
          await tx.execute(sql`select pg_sleep(${holdMs / 1000})`);
          return true;
        },
        { database: handle },
      );

    const results = await Promise.all([
      activate(separateConnection(), 300),
      activate(separateConnection(), 0),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    const organizers =
      await admin`select id from app.organizer where personal_owner_id = ${person.id}`;
    expect(organizers).toHaveLength(1);
  });

  it("two simultaneous records with the same key create a single transaction (NFR9.4)", async () => {
    const person = await createAuthUser("a");
    const space = await arrangePersonalSpace(appServer, person);
    const key = randomUUID();
    const record = (handle: DatabaseHandle, holdMs: number) =>
      withPersonTransaction(
        person,
        async (tx) => {
          const transactions = createTransactionRepository(tx);
          const inserted = await transactions.insertIdempotent({
            transactionId: randomUUID(),
            organizerId: space.organizerId,
            kind: "expense",
            amountCents: 5000,
            categoryId: space.expenseCategoryId,
            occurredOn: "2026-11-28",
            authorMembershipId: space.membershipId,
            idempotencyKey: key,
          });
          await tx.execute(sql`select pg_sleep(${holdMs / 1000})`);
          return inserted ?? (await transactions.findByIdempotencyKey(space.membershipId, key));
        },
        { database: handle },
      );

    const [a, b] = await Promise.all([
      record(separateConnection(), 300),
      record(separateConnection(), 0),
    ]);
    expect(a?.transactionId).toBeDefined();
    expect(a?.transactionId).toBe(b?.transactionId);
    const rows = await admin`select 1 from app.transaction where idempotency_key = ${key}`;
    expect(rows).toHaveLength(1);
  });
});

/** Inlines the parameters of a drizzle query for EXPLAIN (test-only, trusted values). */
function interpolate(text: string, params: unknown[]): string {
  return text.replace(/\$(\d+)/g, (_, index: string) => {
    const value = params[Number(index) - 1];
    return typeof value === "number" ? String(value) : `'${String(value).replaceAll("'", "''")}'`;
  });
}
