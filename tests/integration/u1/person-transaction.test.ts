import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDatabase, getDatabase } from "@/platform/db/client";
import { MissingIdentityError } from "@/platform/db/errors";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { userProfile } from "@/platform/db/schema";
import { adminSql, createAuthUser, type TestPerson } from "../support/db";

// NFR4.5: the identity holds only inside the transaction, and the connection goes back to the
// pool clean. The pool has a single connection (NFR10.2), so the query after the transaction
// runs on the very same connection.
const admin = adminSql();
let person: TestPerson;

beforeAll(async () => {
  person = await createAuthUser("a");
});

afterAll(async () => {
  await closeDatabase();
});

describe("withPersonTransaction against the local Supabase", () => {
  it("applies role and identity inside the transaction", async () => {
    const rows = await withPersonTransaction(person, (tx) =>
      tx.execute<{ uid: string; role: string }>(
        sql`select auth.uid()::text as uid, current_user::text as role`,
      ),
    );
    expect(rows[0]).toEqual({ uid: person.id, role: "authenticated" });
  });

  it("returns the connection to the pool without role or identity", async () => {
    await withPersonTransaction(person, (tx) => tx.execute(sql`select 1`));
    const [after] = await getDatabase().client<{ role: string; claims: string | null }[]>`
      select current_user::text as role, nullif(current_setting('request.jwt.claims', true), '') as claims`;
    expect(after).toEqual({ role: "app_server", claims: null });
  });

  it("rolls everything back when the work fails", async () => {
    await expect(
      withPersonTransaction(person, async (tx) => {
        await tx.insert(userProfile).values({
          personId: person.id,
          displayName: "Ana",
          email: person.email,
          activatedAt: new Date(),
        });
        throw new Error("subscriber failed");
      }),
    ).rejects.toThrow("subscriber failed");
    const rows = await admin`select 1 from app.user_profile where person_id = ${person.id}`;
    expect(rows).toHaveLength(0);
  });

  it("commits the work when it succeeds", async () => {
    await withPersonTransaction(person, (tx) =>
      tx.insert(userProfile).values({
        personId: person.id,
        displayName: "Ana",
        email: person.email,
        activatedAt: new Date(),
      }),
    );
    const rows =
      await admin`select display_name from app.user_profile where person_id = ${person.id}`;
    expect(rows[0]?.display_name).toBe("Ana");
  });

  it("opens nothing without a person", async () => {
    await expect(
      withPersonTransaction({ personId: "", sessionId: person.sessionId }, async () => 1),
    ).rejects.toBeInstanceOf(MissingIdentityError);
  });

  it("surfaces a refused write as the driver error with its SQLSTATE", async () => {
    const other = await createAuthUser("b");
    await expect(
      withPersonTransaction(person, (tx) =>
        tx.insert(userProfile).values({ personId: other.id, displayName: "X", email: other.email }),
      ),
    ).rejects.toMatchObject({ code: "42501" });
  });
});
