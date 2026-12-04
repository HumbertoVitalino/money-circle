import { afterEach, describe, expect, it, vi } from "vitest";
import type { ServerFunctions } from "@/platform/db/server-call";
import {
  addressKey,
  clientAddress,
  emailAddressKey,
  emailKey,
  hmacSecret,
  invitationKey,
  keyHash,
  LOCAL_ADDRESS,
  personKey,
} from "./keys";
import { createRateLimiter, LIMITS } from "./limiter";

const SECRET = "x".repeat(32);

afterEach(() => {
  vi.unstubAllEnvs();
});

/** An in-memory stand-in for the private.* functions, with the same counting rules. */
function fakeCalls() {
  const counts = new Map<string, number>();
  const calls: { fn: string; args: Record<string, unknown> }[] = [];
  const call = async <F extends keyof ServerFunctions>(fn: F, args: ServerFunctions[F]["args"]) => {
    calls.push({ fn, args: args as Record<string, unknown> });
    const a = args as { action: string; keyHash: string; max: number };
    const id = `${a.action}|${a.keyHash}`;
    if (fn === "private.check_attempt") {
      counts.set(id, (counts.get(id) ?? 0) + 1);
      return ((counts.get(id) ?? 0) <= a.max) as ServerFunctions[F]["result"];
    }
    if (fn === "private.is_blocked")
      return ((counts.get(id) ?? 0) >= a.max) as ServerFunctions[F]["result"];
    counts.set(id, (counts.get(id) ?? 0) + 1);
    return undefined as ServerFunctions[F]["result"];
  };
  return { call, calls };
}

describe("rate limit keys (security-design §2)", () => {
  it("are HMACs that never contain the email or the address", () => {
    const key = emailKey("Ana@Exemplo.com ", SECRET);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).toBe(emailKey("ana@exemplo.com", SECRET));
    expect(key).not.toContain("ana");
    expect(addressKey("200.1.2.3", SECRET)).not.toBe(keyHash("email", "200.1.2.3", SECRET));
    expect(emailAddressKey("ana@exemplo.com", "200.1.2.3", SECRET)).not.toBe(
      emailKey("ana@exemplo.com", SECRET),
    );
    expect(emailKey("ana@exemplo.com", "y".repeat(32))).not.toBe(key);
  });

  it("need a secret of at least 32 characters", () => {
    vi.stubEnv("AUTH_ATTEMPT_HMAC_SECRET", "short");
    expect(() => hmacSecret()).toThrow("AUTH_ATTEMPT_HMAC_SECRET");
    vi.stubEnv("AUTH_ATTEMPT_HMAC_SECRET", SECRET);
    expect(hmacSecret()).toBe(SECRET);
  });

  it("trust the forwarded address only on Vercel", () => {
    const headers = new Headers({ "x-forwarded-for": "200.1.2.3, 10.0.0.1" });
    expect(clientAddress(headers, true)).toBe("200.1.2.3");
    expect(clientAddress(headers, false)).toBe(LOCAL_ADDRESS);
    expect(clientAddress(new Headers(), true)).toBe(LOCAL_ADDRESS);
  });
});

describe("rate limiter (NFR3.7)", () => {
  it("uses the limits of security-design §2", () => {
    expect(LIMITS.signInFailuresByEmailAndAddress).toMatchObject({ max: 5, windowSeconds: 900 });
    expect(LIMITS.signInFailuresByEmail).toMatchObject({ max: 30, windowSeconds: 3600 });
    expect(LIMITS.attemptsByAddress).toMatchObject({ max: 20, windowSeconds: 900 });
    expect(LIMITS.resendByEmail).toMatchObject({ max: 1, windowSeconds: 60 });
  });

  it("blocks the sixth sign-in after 5 failures of the same email and address", async () => {
    const fake = fakeCalls();
    const limiter = createRateLimiter({ call: fake.call, secret: SECRET });
    for (let i = 0; i < 5; i += 1) {
      expect(await limiter.allowSignIn("ana@exemplo.com", "200.1.2.3")).toBe(true);
      await limiter.recordSignInFailure("ana@exemplo.com", "200.1.2.3");
    }
    expect(await limiter.allowSignIn("ana@exemplo.com", "200.1.2.3")).toBe(false);
    // Someone else's address does not lock Ana out.
    expect(await limiter.allowSignIn("ana@exemplo.com", "189.9.9.9")).toBe(true);
  });

  it("blocks an address after 20 attempts of sign-in or sign-up", async () => {
    const fake = fakeCalls();
    const limiter = createRateLimiter({ call: fake.call, secret: SECRET });
    for (let i = 0; i < 20; i += 1) expect(await limiter.allowSignUp("200.1.2.3")).toBe(true);
    expect(await limiter.allowSignUp("200.1.2.3")).toBe(false);
    expect(await limiter.allowSignIn("bia@exemplo.com", "200.1.2.3")).toBe(false);
  });

  it("allows one resend per email per window", async () => {
    const fake = fakeCalls();
    const limiter = createRateLimiter({ call: fake.call, secret: SECRET });
    expect(await limiter.allowResend("ana@exemplo.com")).toBe(true);
    expect(await limiter.allowResend("ana@exemplo.com")).toBe(false);
    expect(await limiter.allowResend("bia@exemplo.com")).toBe(true);
  });

  it("allows one recovery link per email per minute and five per hour, by HMAC (U7, BR21.9)", async () => {
    expect(LIMITS.recoveryByEmailMinute).toMatchObject({ max: 1, windowSeconds: 60 });
    expect(LIMITS.recoveryByEmailHour).toMatchObject({ max: 5, windowSeconds: 3600 });
    const fake = fakeCalls();
    const limiter = createRateLimiter({ call: fake.call, secret: SECRET });
    expect(await limiter.allowRecovery("ana@exemplo.com")).toBe(true);
    expect(fake.calls.map((c) => c.args.action)).toEqual(["recovery_email", "recovery_email_hour"]);
    expect(fake.calls.every((c) => c.args.keyHash === emailKey("ana@exemplo.com", SECRET))).toBe(
      true,
    );
    expect(await limiter.allowRecovery("ana@exemplo.com")).toBe(false);
    expect(fake.calls).toHaveLength(3);
    expect(await limiter.allowRecovery("bia@exemplo.com")).toBe(true);
  });

  it("refuses a recovery when the hourly counter is full (U7, BR21.9)", async () => {
    const limiter = createRateLimiter({
      secret: SECRET,
      call: (async (_fn: string, args: { action: string }) =>
        args.action === "recovery_email") as never,
    });
    expect(await limiter.allowRecovery("ana@exemplo.com")).toBe(false);
  });

  it("blocks an address after 20 unknown invitation codes in 15 minutes (U3, NFR3.15)", async () => {
    expect(LIMITS.unknownInviteCodesByAddress).toMatchObject({
      action: "invite_open",
      max: 20,
      windowSeconds: 900,
    });
    const fake = fakeCalls();
    const limiter = createRateLimiter({ call: fake.call, secret: SECRET });
    for (let i = 0; i < 20; i += 1) {
      expect(await limiter.allowInviteOpen("200.1.2.3")).toBe(true);
      await limiter.recordUnknownInvite("200.1.2.3");
    }
    expect(await limiter.allowInviteOpen("200.1.2.3")).toBe(false);
    expect(await limiter.allowInviteOpen("189.9.9.9")).toBe(true);
  });

  it("takes the invitation counters with HMAC keys only, never the email (U3, BR10.9)", async () => {
    const calls: { fn: string; args: unknown }[] = [];
    const limiter = createRateLimiter({
      secret: SECRET,
      call: async (fn, args) => {
        calls.push({ fn, args });
        return true as never;
      },
    });
    const organizerId = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
    expect(
      await limiter.takeInviteQuota({
        personId: "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f",
        organizerId,
        email: "Beto@Exemplo.com",
      }),
    ).toBe(true);
    expect(calls[0]).toEqual({
      fn: "private.take_invite_quota",
      args: {
        personKey: personKey("6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f", SECRET),
        invitationKey: invitationKey(organizerId, "beto@exemplo.com", SECRET),
      },
    });
    expect(JSON.stringify(calls)).not.toMatch(/beto|6f1f5a0e/i);
    expect(invitationKey(organizerId, "beto@exemplo.com", SECRET)).not.toBe(
      invitationKey(organizerId, "caio@exemplo.com", SECRET),
    );
  });

  it("sends only hashed keys to the database", async () => {
    const fake = fakeCalls();
    const limiter = createRateLimiter({ call: fake.call, secret: SECRET });
    await limiter.allowSignIn("ana@exemplo.com", "200.1.2.3");
    await limiter.recordSignInFailure("ana@exemplo.com", "200.1.2.3");
    expect(JSON.stringify(fake.calls)).not.toMatch(/ana|200\.1\.2\.3/);
  });
});
