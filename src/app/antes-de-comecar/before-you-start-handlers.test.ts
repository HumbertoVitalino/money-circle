import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readSessionMeta } from "@/account/domain/session-meta";
import { INVITE_COOKIE } from "@/app/convite/invite-cookie";
import { createMemoryCookieJar, SESSION_META_COOKIE } from "@/platform/auth/cookies";
import { SessionRevokedError } from "@/platform/db/errors";
import { fail, ok } from "@/shared-kernel/result";
import { handleAcceptPolicy, handleGiveUpSignup } from "./before-you-start-handlers";

vi.mock("@/platform/db/server-call", () => ({ withServerCall: vi.fn(async () => {}) }));
vi.mock("@/app/_server/account-use-cases", () => ({
  acceptPolicyFor: vi.fn(),
  giveUpSignupFor: vi.fn(),
}));

const ORIGIN = "http://localhost:3000";
const SECRET = "k".repeat(64);
const NOW = new Date("2026-12-04T15:00:00Z");
const identity = {
  personId: "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f",
  sessionId: "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d",
  verifiedEmail: "ana@exemplo.com",
  displayName: "Ana",
};
const INPUT = { policyVersion: "2026-12-v1", termsVersion: "2026-12-v1", accepted: true };
const meta = (origin: string | null = ORIGIN) => ({
  origin,
  address: "address",
  correlationId: "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
});

beforeEach(() => vi.stubEnv("APP_ORIGIN", ORIGIN));
afterEach(() => vi.unstubAllEnvs());

describe("handleAcceptPolicy (F3.3; BR21.4, BR21.5)", () => {
  it("accepts and rewrites session_meta with the current versions, so the proxy lets her in", async () => {
    const jar = createMemoryCookieJar();
    const acceptFor = vi.fn(async () => ok({ activated: true }));
    const result = await handleAcceptPolicy(INPUT, {
      meta: meta(),
      jar,
      identity,
      acceptFor,
      now: () => NOW,
      secret: () => SECRET,
    });
    expect(result).toEqual({ ok: true, value: { activated: true, landing: "/painel" } });
    const cookie = jar.getAll().find((c) => c.name === SESSION_META_COOKIE)?.value;
    expect(readSessionMeta(cookie, identity.sessionId, SECRET)).toEqual({
      sid: identity.sessionId,
      pv: "2026-12-v1",
      tv: "2026-12-v1",
      lu: NOW.getTime(),
    });
  });

  it("goes on to the open invitation, which only the server can see (intent 261220, FR4.2)", async () => {
    const invitation = { name: INVITE_COOKIE, value: "c".repeat(43) };
    const jar = createMemoryCookieJar([invitation]);
    const result = await handleAcceptPolicy(INPUT, {
      meta: meta(),
      jar,
      identity,
      acceptFor: vi.fn(async () => ok({ activated: true })),
      now: () => NOW,
      secret: () => SECRET,
    });
    expect(result).toEqual({ ok: true, value: { activated: true, landing: "/convite" } });
    expect(jar.getAll()).toContainEqual(invitation);
  });

  it("answers a version changed with the screen open as a conflict, writing nothing (NFR9.33)", async () => {
    const jar = createMemoryCookieJar();
    const acceptFor = vi.fn(async () => fail("CONFLICT", "policy.versionChanged"));
    const result = await handleAcceptPolicy(INPUT, {
      meta: meta(),
      jar,
      identity,
      acceptFor,
      now: () => NOW,
      secret: () => SECRET,
    });
    expect(result).toMatchObject({
      ok: false,
      kind: "conflict",
      message: "Os textos acabaram de ser atualizados. Leia a nova versão para continuar.",
    });
    expect(jar.written).toEqual([]);
  });

  it("answers an unticked box as validation", async () => {
    const acceptFor = vi.fn(async () => fail("VALIDATION", "policy.acceptanceRequired"));
    const result = await handleAcceptPolicy(
      { ...INPUT, accepted: false },
      { meta: meta(), jar: createMemoryCookieJar(), identity, acceptFor, secret: () => SECRET },
    );
    expect(result).toMatchObject({ ok: false, kind: "validation" });
  });

  it("clears the cookies when the session was revoked meanwhile", async () => {
    const jar = createMemoryCookieJar([{ name: "sb-x-auth-token", value: "t" }]);
    const acceptFor = vi.fn(async () => Promise.reject(new SessionRevokedError()));
    const result = await handleAcceptPolicy(INPUT, { meta: meta(), jar, identity, acceptFor });
    expect(result).toMatchObject({ ok: false, reason: "session_revoked" });
    expect(jar.getAll()).toEqual([]);
  });

  it("refuses another origin and a request without session without calling the use case", async () => {
    const acceptFor = vi.fn();
    expect(
      await handleAcceptPolicy(INPUT, {
        meta: meta("https://evil.example"),
        jar: createMemoryCookieJar(),
        identity,
        acceptFor,
      }),
    ).toMatchObject({ ok: false, kind: "forbidden" });
    expect(
      await handleAcceptPolicy(INPUT, {
        meta: meta(),
        jar: createMemoryCookieJar(),
        identity: null,
        acceptFor,
      }),
    ).toMatchObject({ ok: false, kind: "unauthenticated" });
    expect(acceptFor).not.toHaveBeenCalled();
  });

  it("answers an unexpected failure with a correlation id", async () => {
    const acceptFor = vi.fn(async () => Promise.reject(new Error("db down")));
    const result = await handleAcceptPolicy(INPUT, {
      meta: meta(),
      jar: createMemoryCookieJar(),
      identity,
      acceptFor,
    });
    expect(result).toMatchObject({ ok: false, kind: "unexpected" });
  });
});

describe("handleGiveUpSignup (F3.5, BR21.24)", () => {
  it("removes the person without profile and clears the cookies", async () => {
    const jar = createMemoryCookieJar([{ name: "sb-x-auth-token", value: "t" }]);
    const giveUpFor = vi.fn(async () => ok({ removed: true }));
    expect(await handleGiveUpSignup({ meta: meta(), jar, identity, giveUpFor })).toEqual({
      ok: true,
      value: { removed: true },
    });
    expect(jar.getAll()).toEqual([]);
  });

  it("refuses an activated person, keeping the session", async () => {
    const jar = createMemoryCookieJar([{ name: "sb-x-auth-token", value: "t" }]);
    const giveUpFor = vi.fn(async () => fail("FORBIDDEN", "account.alreadyActivated"));
    const result = await handleGiveUpSignup({ meta: meta(), jar, identity, giveUpFor });
    expect(result).toMatchObject({
      ok: false,
      kind: "forbidden",
      reason: "account.alreadyActivated",
    });
    expect(jar.getAll()).toHaveLength(1);
  });
});
