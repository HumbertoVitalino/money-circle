import { sql } from "drizzle-orm";
import { afterAll, describe, expect, it } from "vitest";
import { createCategoryRepository } from "@/categories/infrastructure/category-repository";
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

// BR6.2, BR6.4, NFR9.9: the U2 writes of the category repository against the local Supabase.
// arrangePersonalSpace creates "Alimentação" (expense, position 0) and "Salário" (income, 10).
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

async function arrange(): Promise<{ person: TestPerson; space: PersonalSpace }> {
  const person = await createAuthUser("a");
  return { person, space: await arrangePersonalSpace(appServer, person) };
}

function repositoryFor<T>(
  person: TestPerson,
  work: (categories: ReturnType<typeof createCategoryRepository>) => Promise<T>,
  options?: { database: DatabaseHandle },
): Promise<T> {
  return withPersonTransaction(person.id, (tx) => work(createCategoryRepository(tx)), options);
}

describe("insert", () => {
  it("puts a new category at the end of the order of its kind (BR6.4)", async () => {
    const { person, space } = await arrange();
    const { organizerId } = space;
    const created = await repositoryFor(person, async (categories) => [
      await categories.insert({ organizerId, kind: "expense", name: "Pet" }),
      await categories.insert({ organizerId, kind: "expense", name: "Viagem" }),
      await categories.insert({ organizerId, kind: "income", name: "Pet" }),
    ]);
    expect(created).toMatchObject([
      { name: "Pet", kind: "expense", sortOrder: 1, isDefault: false, archivedAt: null },
      { name: "Viagem", kind: "expense", sortOrder: 2 },
      { name: "Pet", kind: "income", sortOrder: 11 },
    ]);
  });

  it("refuses a name that differs only by case and accents, without aborting (BR6.2)", async () => {
    const { person, space } = await arrange();
    const { organizerId } = space;
    const result = await repositoryFor(person, async (categories) => ({
      duplicate: await categories.insert({ organizerId, kind: "expense", name: "ALIMENTACAO" }),
      found: await categories.findByName(organizerId, "expense", "alimentaçâo"),
      itself: await categories.findByName(
        organizerId,
        "expense",
        "Alimentação",
        space.expenseCategoryId,
      ),
      otherKind: await categories.findByName(organizerId, "income", "Alimentação"),
      after: await categories.insert({ organizerId, kind: "expense", name: "Pet" }),
    }));
    expect(result.duplicate).toBeNull();
    expect(result.found?.categoryId).toBe(space.expenseCategoryId);
    expect(result.itself).toBeNull();
    expect(result.otherKind).toBeNull();
    expect(result.after?.name).toBe("Pet");
  });

  it("records a single category for two simultaneous creations (NFR9.9)", async () => {
    const { person, space } = await arrange();
    const create = (name: string, holdMs: number) =>
      withPersonTransaction(
        person.id,
        async (tx) => {
          const created = await createCategoryRepository(tx).insert({
            organizerId: space.organizerId,
            kind: "expense",
            name,
          });
          await tx.execute(sql`select pg_sleep(${holdMs / 1000})`);
          return created;
        },
        { database: separateConnection() },
      );
    const results = await Promise.all([create("Pet", 300), create("pet", 0)]);
    expect(results.filter(Boolean)).toHaveLength(1);
    const rows = await admin`select 1 from app.category
                             where organizer_id = ${space.organizerId} and lower(name) = 'pet'`;
    expect(rows).toHaveLength(1);
  });
});

describe("rename", () => {
  it("accepts a change of spelling and refuses the name of another category (BR6.2)", async () => {
    const { person, space } = await arrange();
    const { organizerId } = space;
    const result = await repositoryFor(person, async (categories) => {
      const pet = (await categories.insert({ organizerId, kind: "expense", name: "pet" }))!;
      const spelling = await categories.rename(organizerId, pet.categoryId, "Pet");
      const taken = await categories.rename(organizerId, pet.categoryId, "alimentacao");
      // The transaction goes on after the collision.
      const after = await categories.rename(organizerId, pet.categoryId, "Bichos");
      return { spelling, taken, after, stored: await categories.findById(pet.categoryId) };
    });
    expect(result).toMatchObject({ spelling: "renamed", taken: "duplicate", after: "renamed" });
    expect(result.stored).toMatchObject({ name: "Bichos", sortOrder: 1, kind: "expense" });
  });

  it("refuses the fixed Outras and the category of another person", async () => {
    const { person, space } = await arrange();
    const stranger = await arrange();
    await admin`insert into app.category (organizer_id, name, kind, is_default, sort_order)
                values (${space.organizerId}, 'Outras', 'expense', true, 9)`;
    const result = await repositoryFor(person, async (categories) => {
      const others = (await categories.findByName(space.organizerId, "expense", "Outras"))!;
      return {
        others: await categories.rename(space.organizerId, others.categoryId, "Diversos"),
        archived: await categories.archive(space.organizerId, others.categoryId),
        foreign: await categories.rename(
          stranger.space.organizerId,
          stranger.space.expenseCategoryId,
          "Minha",
        ),
        // Right category, wrong organizer.
        mismatched: await categories.archive(stranger.space.organizerId, space.expenseCategoryId),
      };
    });
    expect(result).toEqual({
      others: "refused",
      archived: false,
      foreign: "refused",
      mismatched: false,
    });
  });
});

describe("archive, restore and listing", () => {
  it("keeps the position and lists archived categories only in the full list", async () => {
    const { person, space } = await arrange();
    const { organizerId } = space;
    const result = await repositoryFor(person, async (categories) => {
      await categories.insert({ organizerId, kind: "expense", name: "Pet" });
      const archived = await categories.archive(organizerId, space.expenseCategoryId);
      const active = await categories.listActive(organizerId, "expense");
      const all = await categories.listAll(organizerId);
      const restored = await categories.restore(organizerId, space.expenseCategoryId);
      return {
        archived,
        active,
        all,
        restored,
        after: await categories.listActive(organizerId, "expense"),
      };
    });
    expect(result.archived).toBe(true);
    expect(result.restored).toBe(true);
    expect(result.active.map((c) => c.name)).toEqual(["Pet"]);
    expect(result.all.map((c) => [c.kind, c.name, c.archivedAt !== null])).toEqual([
      ["expense", "Alimentação", true],
      ["expense", "Pet", false],
      ["income", "Salário", false],
    ]);
    expect(result.after.map((c) => c.name)).toEqual(["Alimentação", "Pet"]);
  });

  it("orders equal positions by name, the same way every time (NFR9.9)", async () => {
    const { person, space } = await arrange();
    await admin`insert into app.category (organizer_id, name, kind, sort_order)
                values (${space.organizerId}, 'Zelo', 'expense', 5),
                       (${space.organizerId}, 'Bichos', 'expense', 5)`;
    const names = await repositoryFor(person, async (categories) =>
      (await categories.listActive(space.organizerId, "expense")).map((c) => c.name),
    );
    expect(names).toEqual(["Alimentação", "Bichos", "Zelo"]);
  });

  it("deletes the categories of the organizer through the database function (BR8.3)", async () => {
    const { person, space } = await arrange();
    await admin`delete from app.transaction where organizer_id = ${space.organizerId}`;
    const left = await repositoryFor(person, async (categories) => {
      await categories.deleteByOrganizer(space.organizerId);
      return categories.listAll(space.organizerId);
    });
    expect(left).toEqual([]);
  });
});
