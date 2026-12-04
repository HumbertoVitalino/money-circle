import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  arrangePersonalSpace,
  asAnonymousAuthenticated,
  asPerson,
  createAuthUser,
  expectDbError,
  type PersonalSpace,
  SQLSTATE,
  type TestPerson,
} from "../support/db";

// NFR3.9–NFR3.11, BR6.8, BR8.2: what the database lets anyone do with a category. Ana owns
// her organizer, Caio is an active member of it (arranged by the migration owner, since only
// U3 adds members) and Beto is not a member.
const admin = adminSql();
const appServer = appServerSql();

let ana: TestPerson;
let beto: TestPerson;
let caio: TestPerson;
let space: PersonalSpace;

const otherExpenseId = randomUUID();
const otherIncomeId = randomUUID();
const petId = randomUUID();

beforeAll(async () => {
  ana = await createAuthUser("a", "Ana");
  beto = await createAuthUser("b", "Beto");
  caio = await createAuthUser("c", "Caio");
  space = await arrangePersonalSpace(appServer, ana);
  await arrangePersonalSpace(appServer, beto);
  await arrangePersonalSpace(appServer, caio);
  await asPerson(appServer, ana.id, async (tx) => {
    await tx`insert into app.category (id, organizer_id, name, kind, is_default, sort_order)
             values (${otherExpenseId}, ${space.organizerId}, 'Outras', 'expense', true, 9),
                    (${otherIncomeId}, ${space.organizerId}, 'Outras', 'income', true, 14),
                    (${petId}, ${space.organizerId}, 'Pet', 'expense', false, 10)`;
  });
  await admin`insert into app.membership (organizer_id, person_id, role, status)
              values (${space.organizerId}, ${caio.id}, 'member', 'active')`;
});

async function categoriesOfAna() {
  return admin`select id, organizer_id, name, kind, is_default, sort_order, archived_at
               from app.category where organizer_id = ${space.organizerId} order by id`;
}

describe("a person who is not a member (NFR3.11)", () => {
  it("cannot insert a category into the organizer", async () => {
    await expectDbError(
      asPerson(
        appServer,
        beto.id,
        (tx) =>
          tx`insert into app.category (organizer_id, name, kind, sort_order)
             values (${space.organizerId}, 'Invasão', 'expense', 50)`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("changes no row when renaming or archiving its categories", async () => {
    const before = await categoriesOfAna();
    await asPerson(appServer, beto.id, async (tx) => {
      const renamed = await tx`update app.category set name = 'Invasor' where id = ${petId}`;
      const archived = await tx`update app.category set archived_at = now()
                                where organizer_id = ${space.organizerId}`;
      expect(renamed.count).toBe(0);
      expect(archived.count).toBe(0);
    });
    expect(await categoriesOfAna()).toEqual(before);
  });

  it("cannot delete its categories, directly or by the cleanup function", async () => {
    const before = await categoriesOfAna();
    await expectDbError(
      asPerson(appServer, beto.id, (tx) => tx`delete from app.category where id = ${petId}`),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asPerson(
        appServer,
        beto.id,
        (tx) => tx`select app.delete_organizer_categories(${space.organizerId})`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    await expectDbError(
      asAnonymousAuthenticated(
        appServer,
        (tx) => tx`select app.delete_organizer_categories(${space.organizerId})`,
      ),
      SQLSTATE.insufficientPrivilege,
    );
    expect(await categoriesOfAna()).toEqual(before);
  });
});

describe("an active member (NFR3.9, NFR3.10)", () => {
  it.each([
    `organizer_id = '${randomUUID()}'`,
    "kind = 'income'",
    "is_default = true",
    "sort_order = 0",
    `id = '${randomUUID()}'`,
  ])("cannot change %s", async (assignment) => {
    await expectDbError(
      asPerson(appServer, ana.id, (tx) =>
        tx.unsafe(`update app.category set ${assignment} where id = $1`, [petId]),
      ),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("cannot delete a category directly", async () => {
    await expectDbError(
      asPerson(appServer, ana.id, (tx) => tx`delete from app.category where id = ${petId}`),
      SQLSTATE.insufficientPrivilege,
    );
  });

  it("changes neither the name nor the archiving of the default Outras of each kind", async () => {
    await asPerson(appServer, ana.id, async (tx) => {
      for (const id of [otherExpenseId, otherIncomeId]) {
        const renamed = await tx`update app.category set name = 'Diversos' where id = ${id}`;
        const archived = await tx`update app.category set archived_at = now() where id = ${id}`;
        expect(renamed.count).toBe(0);
        expect(archived.count).toBe(0);
      }
    });
    const rows = await admin`select name, archived_at from app.category
                             where id in (${otherExpenseId}, ${otherIncomeId})`;
    expect(rows).toEqual([
      { name: "Outras", archived_at: null },
      { name: "Outras", archived_at: null },
    ]);
  });

  it("renames, archives and restores, as owner or as member (FR3.2)", async () => {
    await asPerson(appServer, caio.id, async (tx) => {
      const renamed = await tx`update app.category set name = 'Bichos' where id = ${petId}`;
      const archived = await tx`update app.category set archived_at = now()
                                where id = ${space.expenseCategoryId}`;
      expect(renamed.count).toBe(1);
      expect(archived.count).toBe(1);
    });
    await asPerson(appServer, ana.id, async (tx) => {
      const restored = await tx`update app.category set archived_at = null
                                where id = ${space.expenseCategoryId}`;
      const back = await tx`update app.category set name = 'Pet' where id = ${petId}`;
      expect(restored.count).toBe(1);
      expect(back.count).toBe(1);
    });
  });
});

describe("catalog of the U2 migration", () => {
  it("lets authenticated update only name and archived_at, and delete nothing", async () => {
    const columns = await admin<{ column: string }[]>`
      select attname as column from pg_attribute
      where attrelid = 'app.category'::regclass and attnum > 0 and not attisdropped
        and has_column_privilege('authenticated', attrelid, attname, 'update')
      order by attname`;
    expect(columns.map((row) => row.column)).toEqual(["archived_at", "name"]);
    const [table] = await admin`
      select has_table_privilege('authenticated', 'app.category', 'update') as update,
             has_table_privilege('authenticated', 'app.category', 'delete') as delete`;
    expect(table).toEqual({ update: false, delete: false });
  });

  it("gives the cleanup function to authenticated only, with an empty search_path", async () => {
    const [fn] = await admin`
      select p.prosecdef as definer, p.proconfig as config,
             has_function_privilege('authenticated', p.oid, 'execute') as authenticated,
             has_function_privilege('anon', p.oid, 'execute') as anon,
             has_function_privilege('service_role', p.oid, 'execute') as service_role,
             has_function_privilege('app_server', p.oid, 'execute') as app_server
      from pg_proc p where p.oid = 'app.delete_organizer_categories(uuid)'::regprocedure`;
    expect(fn).toEqual({
      definer: true,
      config: ['search_path=""'],
      authenticated: true,
      anon: false,
      service_role: false,
      app_server: false,
    });
  });

  it("keeps the category foreign key checked immediately unless deferred", async () => {
    const [constraint] = await admin`
      select condeferrable as deferrable, condeferred as deferred from pg_constraint
      where conname = 'transaction_category_same_organizer_fk'`;
    expect(constraint).toEqual({ deferrable: true, deferred: false });
  });
});
