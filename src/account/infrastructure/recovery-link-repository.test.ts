import { describe, expect, it } from "vitest";
import { createRecoveryLinkRepository, recoveryTokenKey } from "./recovery-link-repository";

const SECRET = "r".repeat(32);

describe("recovery link marker (BR21.10, security-design §5)", () => {
  it("keeps only an HMAC of the token hash, never the token", () => {
    const key = recoveryTokenKey("pkce_abc123", SECRET);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toContain("abc123");
    expect(recoveryTokenKey("pkce_abc123", "s".repeat(32))).not.toBe(key);
    expect(recoveryTokenKey("pkce_abc124", SECRET)).not.toBe(key);
  });

  it("marks and asks through the closed list of server functions", async () => {
    const calls: { fn: string; args: unknown }[] = [];
    const used = new Set<string>();
    const repo = createRecoveryLinkRepository({
      secret: SECRET,
      call: (async (fn: string, args: { tokenHashHmac: string }) => {
        calls.push({ fn, args });
        if (fn === "app.mark_recovery_link_used") used.add(args.tokenHashHmac);
        else return used.has(args.tokenHashHmac);
      }) as never,
    });
    expect(await repo.wasUsed("tok")).toBe(false);
    await repo.markUsed("tok");
    expect(await repo.wasUsed("tok")).toBe(true);
    expect(calls.map((c) => c.fn)).toEqual([
      "app.recovery_link_was_used",
      "app.mark_recovery_link_used",
      "app.recovery_link_was_used",
    ]);
    expect(calls[1]?.args).toEqual({ tokenHashHmac: recoveryTokenKey("tok", SECRET) });
  });

  it("propagates a database failure", async () => {
    const repo = createRecoveryLinkRepository({
      secret: SECRET,
      call: (async () => {
        throw new Error("down");
      }) as never,
    });
    await expect(repo.markUsed("tok")).rejects.toThrow("down");
  });
});
