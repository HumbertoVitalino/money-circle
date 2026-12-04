import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDatabase } from "@/platform/db/client";
import { SessionRevokedError } from "@/platform/db/errors";
import { withPersonTransaction } from "@/platform/db/person-transaction";
import { userProfile } from "@/platform/db/schema";
import { adminSql, createAuthUser, endSession, liveSession, type Sql } from "../support/db";

// U7 (NFR14.15, BR21.13, BR21.22): every person transaction checks, in its opening command, that
// the device session of the access token still exists. A signature that is still valid is not
// enough after "Sair", a password change, the account deletion or 30 idle days.

let admin: Sql;

beforeAll(() => {
  admin = adminSql();
});

afterAll(async () => {
  await closeDatabase();
});

describe("withPersonTransaction with the live session (NFR14.15)", () => {
  it("neither reads nor writes once the session is gone", async () => {
    const person = await createAuthUser("u7ls");
    await admin`insert into app.user_profile (person_id, display_name, email, activated_at)
                values (${person.id}, 'Antes', ${person.email}, now())`;
    await endSession(person);

    let ran = false;
    await expect(
      withPersonTransaction(person, async (tx) => {
        ran = true;
        return tx.select().from(userProfile);
      }),
    ).rejects.toBeInstanceOf(SessionRevokedError);
    await expect(
      withPersonTransaction(person, (tx) => tx.update(userProfile).set({ displayName: "Depois" })),
    ).rejects.toBeInstanceOf(SessionRevokedError);

    expect(ran).toBe(false);
    const [row] =
      await admin`select display_name from app.user_profile where person_id = ${person.id}`;
    expect(row?.display_name).toBe("Antes");
  });

  it("'Sair' on one device does not end the session of another (BR21.13)", async () => {
    const person = await createAuthUser("u7ls");
    const phone = await liveSession(person);
    const laptop = await liveSession(person);
    await endSession(phone);

    await expect(
      withPersonTransaction(phone, (tx) => tx.execute(sql`select 1`)),
    ).rejects.toBeInstanceOf(SessionRevokedError);
    const rows = await withPersonTransaction(laptop, (tx) =>
      tx.execute<{ uid: string }>(sql`select auth.uid()::text as uid`),
    );
    expect(rows[0]?.uid).toBe(person.id);
  });

  it("refuses a session of the person that expired by not_after", async () => {
    const person = await createAuthUser("u7ls");
    await admin`update auth.sessions set not_after = now() - interval '1 second'
                where id = ${person.sessionId}`;
    await expect(
      withPersonTransaction(person, (tx) => tx.execute(sql`select 1`)),
    ).rejects.toBeInstanceOf(SessionRevokedError);
  });

  it("puts session_id in the claims of the transaction", async () => {
    const person = await createAuthUser("u7ls");
    const rows = await withPersonTransaction(person, (tx) =>
      tx.execute<{ sid: string }>(
        sql`select (current_setting('request.jwt.claims', true)::jsonb ->> 'session_id') as sid`,
      ),
    );
    expect(rows[0]?.sid).toBe(person.sessionId);
  });
});
