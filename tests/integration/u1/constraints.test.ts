import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  adminSql,
  appServerSql,
  arrangePersonalSpace,
  createAuthUser,
  expectDbError,
  type PersonalSpace,
  SQLSTATE,
  type TestPerson,
} from "../support/db";

// The database itself refuses what the use cases must never write (security-design §3,
// "Referências dentro do mesmo organizador" and "Unicidades"). The statements run as the
// migration owner, so the constraint is what refuses them, not RLS.
const admin = adminSql();
const appServer = appServerSql();

let personA: TestPerson;
let spaceA: PersonalSpace;
let spaceB: PersonalSpace;

beforeAll(async () => {
  personA = await createAuthUser("a");
  const personB = await createAuthUser("b");
  spaceA = await arrangePersonalSpace(appServer, personA);
  spaceB = await arrangePersonalSpace(appServer, personB);
});

function insertTransaction(values: {
  organizerId: string;
  categoryId: string;
  membershipId: string;
  amountCents?: number;
  kind?: "expense" | "income";
}) {
  return admin`
    insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on, author_membership_id, idempotency_key)
    values (${values.organizerId}, ${values.kind ?? "expense"}, ${values.amountCents ?? 100}, ${values.categoryId},
            current_date, ${values.membershipId}, ${randomUUID()})`;
}

describe("references inside the same organizer", () => {
  it("refuses a transaction with a category of another organizer", async () => {
    await expectDbError(
      insertTransaction({
        organizerId: spaceA.organizerId,
        categoryId: spaceB.expenseCategoryId,
        membershipId: spaceA.membershipId,
      }),
      SQLSTATE.foreignKeyViolation,
    );
  });

  it("refuses a transaction with an author membership of another organizer", async () => {
    await expectDbError(
      insertTransaction({
        organizerId: spaceA.organizerId,
        categoryId: spaceA.expenseCategoryId,
        membershipId: spaceB.membershipId,
      }),
      SQLSTATE.foreignKeyViolation,
    );
  });

  it("refuses an income transaction: organizers hold only expenses (intent 261206 BR4.1)", async () => {
    await expectDbError(
      insertTransaction({
        organizerId: spaceA.organizerId,
        categoryId: spaceA.expenseCategoryId,
        membershipId: spaceA.membershipId,
        kind: "income",
      }),
      SQLSTATE.checkViolation,
    );
  });
});

describe("amount in integer cents (BR4.1, NFR5.1)", () => {
  it.each([0, -1, 1_000_000_000])("refuses %i cents", async (amountCents) => {
    await expectDbError(
      insertTransaction({
        organizerId: spaceA.organizerId,
        categoryId: spaceA.expenseCategoryId,
        membershipId: spaceA.membershipId,
        amountCents,
      }),
      SQLSTATE.checkViolation,
    );
  });

  it.each([1, 999_999_999])("accepts %i cents", async (amountCents) => {
    const result = await insertTransaction({
      organizerId: spaceA.organizerId,
      categoryId: spaceA.expenseCategoryId,
      membershipId: spaceA.membershipId,
      amountCents,
    });
    expect(result.count).toBe(1);
  });

  it("stores amounts as integer, not floating point", async () => {
    const [column] = await admin`
      select data_type from information_schema.columns
      where table_schema = 'app' and table_name = 'transaction' and column_name = 'amount_cents'`;
    expect(column?.data_type).toBe("integer");
  });
});

describe("uniqueness", () => {
  it("refuses a second active membership of the same person in the same organizer", async () => {
    await expectDbError(
      admin`insert into app.membership (organizer_id, person_id, role, status)
            values (${spaceA.organizerId}, ${personA.id}, 'member', 'active')`,
      SQLSTATE.uniqueViolation,
    );
  });

  it("allows an ended membership next to the active one", async () => {
    // Since U3 an ended membership keeps no person (NFR7.9).
    const result =
      await admin`insert into app.membership (organizer_id, person_id, role, status, ended_at)
                               values (${spaceA.organizerId}, null, 'member', 'ended', now())`;
    expect(result.count).toBe(1);
  });

  it("refuses a second personal organizer of the same person (NFR3.6)", async () => {
    await expectDbError(
      admin`insert into app.organizer (kind, personal_owner_id) values ('personal', ${personA.id})`,
      SQLSTATE.uniqueViolation,
    );
  });

  it("refuses a personal organizer without owner and a shared one with owner", async () => {
    await expectDbError(
      admin`insert into app.organizer (kind) values ('personal')`,
      SQLSTATE.checkViolation,
    );
    await expectDbError(
      admin`insert into app.organizer (kind, personal_owner_id) values ('shared', ${personA.id})`,
      SQLSTATE.checkViolation,
    );
  });

  it("refuses a category name that differs only by case and accents", async () => {
    await expectDbError(
      admin`insert into app.category (organizer_id, name, kind, sort_order)
            values (${spaceA.organizerId}, 'ALIMENTACAO', 'expense', 50)`,
      SQLSTATE.uniqueViolation,
    );
  });

  it("refuses an idempotency key reused by the same author", async () => {
    const key = randomUUID();
    const insert = () => admin`
      insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on, author_membership_id, idempotency_key)
      values (${spaceA.organizerId}, 'expense', 100, ${spaceA.expenseCategoryId}, current_date, ${spaceA.membershipId}, ${key})`;
    await insert();
    await expectDbError(insert(), SQLSTATE.uniqueViolation);
  });
});
