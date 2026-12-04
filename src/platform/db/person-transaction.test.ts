import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { DatabaseUnavailableError, MissingIdentityError, SessionRevokedError } from "./errors";
import { withPersonTransaction } from "./person-transaction";
import { createFakePostgres } from "./testing/fake-postgres";

const PERSON = "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const SESSION_ID = "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d";
const SESSION = { personId: PERSON, sessionId: SESSION_ID };

describe("withPersonTransaction", () => {
  it.each(["", "not-a-uuid", "6f1f5a0e-1c2b-4c3d-9e8f"])(
    "refuses %j as personId without opening a transaction (NFR4.5)",
    async (personId) => {
      const fake = createFakePostgres();
      let ran = false;
      await expect(
        withPersonTransaction(
          { personId, sessionId: SESSION_ID },
          async () => {
            ran = true;
          },
          { database: fake.database },
        ),
      ).rejects.toBeInstanceOf(MissingIdentityError);
      expect(ran).toBe(false);
      expect(fake.log).toEqual([]);
    },
  );

  it.each([undefined, "", "not-a-uuid"])(
    "refuses an identity without a session (%j) without opening a transaction (NFR14.15)",
    async (sessionId) => {
      const fake = createFakePostgres();
      await expect(
        withPersonTransaction(
          { personId: PERSON, sessionId } as { personId: string; sessionId: string },
          async () => undefined,
          { database: fake.database },
        ),
      ).rejects.toBeInstanceOf(MissingIdentityError);
      expect(fake.log).toEqual([]);
    },
  );

  it("runs BEGIN, the identity and live-session SELECT, the work and COMMIT, in this order", async () => {
    const fake = createFakePostgres();
    const result = await withPersonTransaction(
      SESSION,
      async (tx) => {
        await tx.execute(sql`select 'work'`);
        return 42;
      },
      { database: fake.database },
    );

    expect(result).toBe(42);
    expect(fake.log).toHaveLength(4);
    expect(fake.log[0]).toBe("BEGIN");
    expect(fake.log[1]).toBe(
      "select set_config('role', 'authenticated', true), set_config('request.jwt.claims', $1, true), private.assert_live_session($2::uuid, $3::uuid)",
    );
    expect(fake.log[2]).toBe("select 'work'");
    expect(fake.log[3]).toBe("COMMIT");
    expect(JSON.parse(String(fake.queries[0]?.params[0]))).toEqual({
      sub: PERSON,
      role: "authenticated",
      session_id: SESSION_ID,
    });
    expect(fake.queries[0]?.params.slice(1)).toEqual([SESSION_ID, PERSON]);
  });

  it("turns SESSION_REVOKED into SessionRevokedError without running the work (BR21.22)", async () => {
    const fake = createFakePostgres({
      failWhen: {
        match: /assert_live_session/,
        error: Object.assign(new Error("SESSION_REVOKED"), { code: "P0401" }),
      },
    });
    let ran = false;
    await expect(
      withPersonTransaction(
        SESSION,
        async () => {
          ran = true;
        },
        { database: fake.database },
      ),
    ).rejects.toBeInstanceOf(SessionRevokedError);
    expect(ran).toBe(false);
    expect(fake.log.at(-1)).toBe("ROLLBACK");
  });

  it("rolls back and rethrows when the work fails", async () => {
    const fake = createFakePostgres();
    const failure = new Error("subscriber failed");
    await expect(
      withPersonTransaction(
        SESSION,
        async (tx) => {
          await tx.execute(sql`insert into app.organizer default values`);
          throw failure;
        },
        { database: fake.database },
      ),
    ).rejects.toBe(failure);
    expect(fake.log.at(-1)).toBe("ROLLBACK");
    expect(fake.log).not.toContain("COMMIT");
  });

  it("rolls back when applying the identity fails, without running the work", async () => {
    const fake = createFakePostgres({
      failWhen: { match: /set_config/, error: Object.assign(new Error("x"), { code: "42501" }) },
    });
    let ran = false;
    await expect(
      withPersonTransaction(
        SESSION,
        async () => {
          ran = true;
        },
        { database: fake.database },
      ),
    ).rejects.toMatchObject({ code: "42501" });
    expect(ran).toBe(false);
    expect(fake.log).toEqual(["BEGIN", expect.stringContaining("set_config"), "ROLLBACK"]);
  });

  it("turns a connection failure into DatabaseUnavailableError (NFR9.5)", async () => {
    const fake = createFakePostgres({
      beginError: Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" }),
    });
    await expect(
      withPersonTransaction(SESSION, async () => undefined, { database: fake.database }),
    ).rejects.toBeInstanceOf(DatabaseUnavailableError);
  });
});
