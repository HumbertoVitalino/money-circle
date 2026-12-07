import { afterAll, describe, expect, it } from "vitest";
import { closeDatabase } from "@/platform/db/client";
import { type PersonTx, withPersonTransaction } from "@/platform/db/person-transaction";
import { createEvent } from "@/platform/events/events.v1";
import { eventBus } from "@/platform/events/registry";
import {
  adminSql,
  appServerSql,
  arrangePersonalSpace,
  asPerson,
  createAuthUser,
  expectDbError,
  type PersonalSpace,
  SQLSTATE,
  type TestPerson,
  type TxSql,
} from "../support/db";

// BR8.3, NFR9.10: the cleanup of a deleted organizer's categories against the local Supabase.
const admin = adminSql();
const appServer = appServerSql();

interface Arranged {
  person: TestPerson;
  space: PersonalSpace;
}

/** An organizer with its owner, one expense category and one transaction (intent 261206). */
async function arrange(): Promise<Arranged> {
  const person = await createAuthUser("a");
  return { person, space: await arrangePersonalSpace(appServer, person) };
}

async function arrangeWithoutTransactions(): Promise<Arranged> {
  const arranged = await arrange();
  await admin`delete from app.transaction where organizer_id = ${arranged.space.organizerId}`;
  return arranged;
}

async function categoryCount(organizerId: string): Promise<number> {
  const [row] = await admin<{ count: number }[]>`
    select count(*)::int as count from app.category where organizer_id = ${organizerId}`;
  return row?.count ?? -1;
}

afterAll(async () => {
  await closeDatabase();
});

const cleanup = (tx: TxSql, organizerId: string) =>
  tx`select app.delete_organizer_categories(${organizerId})`;

describe("app.delete_organizer_categories (BR8.3)", () => {
  it("lets the active owner delete the categories of that organizer only, twice", async () => {
    const mine = await arrangeWithoutTransactions();
    const other = await arrangeWithoutTransactions();
    await asPerson(appServer, mine.person.id, async (tx) => {
      await cleanup(tx, mine.space.organizerId);
      await cleanup(tx, mine.space.organizerId);
    });
    expect(await categoryCount(mine.space.organizerId)).toBe(0);
    expect(await categoryCount(other.space.organizerId)).toBe(1);
    // Repeating it in a new transaction finds no row and is not an error.
    await asPerson(appServer, mine.person.id, (tx) => cleanup(tx, mine.space.organizerId));
  });

  it("refuses a member who is not the owner, and an owner whose membership ended", async () => {
    const { space } = await arrangeWithoutTransactions();
    const member = await createAuthUser("m");
    await arrangePersonalSpace(appServer, member);
    await admin`insert into app.membership (organizer_id, person_id, role, status)
                values (${space.organizerId}, ${member.id}, 'member', 'active')`;
    await expectDbError(
      asPerson(appServer, member.id, (tx) => cleanup(tx, space.organizerId)),
      SQLSTATE.insufficientPrivilege,
    );

    const ended = await arrangeWithoutTransactions();
    // Since U3 an ended membership keeps no person, name or last use (NFR7.9).
    await admin`update app.membership
                set status = 'ended', ended_at = now(), person_id = null, display_name = null,
                    last_used_at = null
                where id = ${ended.space.membershipId}`;
    await expectDbError(
      asPerson(appServer, ended.person.id, (tx) => cleanup(tx, ended.space.organizerId)),
      SQLSTATE.insufficientPrivilege,
    );
    expect(await categoryCount(space.organizerId)).toBe(1);
    expect(await categoryCount(ended.space.organizerId)).toBe(1);
  });

  it("succeeds when the transactions are deleted later in the same transaction", async () => {
    const { person, space } = await arrange();
    // The migration owner stands in for the Ledger subscriber (U4), which deletes the
    // transactions after the categories are gone.
    await admin.begin(async (tx) => {
      const claims = JSON.stringify({ sub: person.id, role: "authenticated" });
      await tx`select set_config('role', 'authenticated', true), set_config('request.jwt.claims', ${claims}, true)`;
      await cleanup(tx, space.organizerId);
      await tx`reset role`;
      await tx`delete from app.transaction where organizer_id = ${space.organizerId}`;
    });
    expect(await categoryCount(space.organizerId)).toBe(0);
  });

  it("rolls everything back when a transaction is left pointing at a deleted category", async () => {
    const { person, space } = await arrange();
    await expectDbError(
      asPerson(appServer, person.id, (tx) => cleanup(tx, space.organizerId)),
      SQLSTATE.foreignKeyViolation,
    );
    expect(await categoryCount(space.organizerId)).toBe(1);
    expect(
      await admin`select 1 from app.transaction where organizer_id = ${space.organizerId}`,
    ).toHaveLength(1);
  });

  it("is undone when something fails after the reaction to the published event", async () => {
    const { person, space } = await arrangeWithoutTransactions();
    const publish = (tx: PersonTx) =>
      eventBus.publish(
        tx,
        createEvent("OrganizerDeleted", {
          organizerId: space.organizerId,
          reason: "deleted-by-owner",
        }),
      );
    await expect(
      withPersonTransaction(person, async (tx) => {
        await publish(tx);
        throw new Error("failed after the cleanup");
      }),
    ).rejects.toThrow("failed after the cleanup");
    expect(await categoryCount(space.organizerId)).toBe(1);

    // Published twice through the real registry: everything goes, with no error.
    await withPersonTransaction(person, async (tx) => {
      await publish(tx);
      await publish(tx);
    });
    expect(await categoryCount(space.organizerId)).toBe(0);
  });

  it("keeps the immediate check of the foreign key outside the cleanup", async () => {
    const { person, space } = await arrange();
    let reached = false;
    await expectDbError(
      asPerson(appServer, person.id, async (tx) => {
        await tx`insert into app.transaction (organizer_id, kind, amount_cents, category_id, occurred_on,
                                              author_membership_id, idempotency_key)
                 values (${space.organizerId}, 'expense', 100, gen_random_uuid(), current_date,
                         ${space.membershipId}, gen_random_uuid())`;
        reached = true;
      }),
      SQLSTATE.foreignKeyViolation,
    );
    expect(reached).toBe(false);
  });
});
