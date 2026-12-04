import type postgres from "postgres";
import { describe, expect, it } from "vitest";
import { DatabaseUnavailableError } from "./errors";
import {
  SERVER_FUNCTIONS,
  type ServerFunctionName,
  UnknownServerFunctionError,
  withServerCall,
} from "./server-call";

function fakeClient(rows: unknown[] = [{ result: true }], error?: unknown) {
  const calls: { text: string; values: unknown[] }[] = [];
  const client = ((strings: TemplateStringsArray, ...values: unknown[]) => {
    calls.push({ text: strings.join("$"), values });
    return error ? Promise.reject(error) : Promise.resolve(rows);
  }) as unknown as postgres.Sql;
  return { calls, database: { client } };
}

describe("withServerCall", () => {
  it("accepts exactly the U1 and U3 private functions and the U7 recovery-link marker", () => {
    expect([...SERVER_FUNCTIONS].sort()).toEqual([
      "app.mark_recovery_link_used",
      "app.recovery_link_was_used",
      "private.check_attempt",
      "private.health",
      "private.invitation_preview",
      "private.is_blocked",
      "private.record_failure",
      "private.record_metric",
      "private.take_invite_quota",
    ]);
  });

  it("calls the U3 functions with their arguments only", async () => {
    const preview = fakeClient([{ result: { state: "expired" } }]);
    expect(
      await withServerCall(
        "private.invitation_preview",
        { tokenHash: "f".repeat(64) },
        { database: preview.database },
      ),
    ).toEqual({ state: "expired" });
    expect(preview.calls[0]?.text).toContain("private.invitation_preview(");
    expect(preview.calls[0]?.values).toEqual(["f".repeat(64)]);

    const quota = fakeClient([{ result: false }]);
    expect(
      await withServerCall(
        "private.take_invite_quota",
        { personKey: "p", invitationKey: "i" },
        { database: quota.database },
      ),
    ).toBe(false);
    expect(quota.calls[0]?.values).toEqual(["p", "i"]);
  });

  it.each(["app.is_active_member", "private.health; drop table app.transaction", "toString"])(
    "refuses %j",
    async (name) => {
      const fake = fakeClient();
      await expect(
        withServerCall(name as ServerFunctionName, {} as never, { database: fake.database }),
      ).rejects.toBeInstanceOf(UnknownServerFunctionError);
      expect(fake.calls).toEqual([]);
    },
  );

  it("calls private.check_attempt with its arguments and returns the answer", async () => {
    const fake = fakeClient([{ result: false }]);
    const allowed = await withServerCall(
      "private.check_attempt",
      { action: "auth_ip", keyHash: "abc", max: 20, windowSeconds: 900 },
      { database: fake.database },
    );
    expect(allowed).toBe(false);
    expect(fake.calls[0]?.text).toContain("private.check_attempt(");
    expect(fake.calls[0]?.values).toEqual(["auth_ip", "abc", 20, 900]);
  });

  it("rounds the metric duration to whole milliseconds", async () => {
    const fake = fakeClient([{ result: "" }]);
    await withServerCall(
      "private.record_metric",
      { route: "api:saude", outcome: "ok", durationMs: 12.7 },
      { database: fake.database },
    );
    expect(fake.calls[0]?.values).toEqual(["api:saude", "ok", 13]);
  });

  it("maps a connection failure to DatabaseUnavailableError", async () => {
    const fake = fakeClient([], Object.assign(new Error("down"), { code: "CONNECT_TIMEOUT" }));
    await expect(
      withServerCall("private.health", {}, { database: fake.database }),
    ).rejects.toBeInstanceOf(DatabaseUnavailableError);
  });

  it("keeps other database errors as they are", async () => {
    const failure = Object.assign(new Error("denied"), { code: "42501" });
    const fake = fakeClient([], failure);
    await expect(withServerCall("private.health", {}, { database: fake.database })).rejects.toBe(
      failure,
    );
  });
});
