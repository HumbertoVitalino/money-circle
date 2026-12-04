import { describe, expect, it } from "vitest";
import {
  decideSessionMeta,
  IDLE_LIMIT_MS,
  initialLastUse,
  readSessionMeta,
  REWRITE_AFTER_MS,
  type SessionMeta,
  SessionMetaSecretError,
  signSessionMeta,
} from "./session-meta";

const SECRET = "0123456789abcdef0123456789abcdef-test";
const SID = "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d";
const CURRENT = { policyVersion: "2026-12-v1", termsVersion: "2026-12-v1" };
const NOW = new Date("2026-12-04T12:00:00.000Z");
const META: SessionMeta = { sid: SID, pv: "2026-12-v1", tv: "2026-12-v1", lu: NOW.getTime() };

describe("session_meta cookie (security-design §2)", () => {
  it("reads back what was signed", () => {
    const value = signSessionMeta(META, SECRET);
    expect(readSessionMeta(value, SID, SECRET)).toEqual(META);
  });

  it("treats a forged signature, another secret or a changed payload as absent", () => {
    const value = signSessionMeta(META, SECRET);
    const [payload] = value.split(".");
    expect(readSessionMeta(`${payload}.AAAA`, SID, SECRET)).toBeNull();
    expect(readSessionMeta(value, SID, `${SECRET}-other`)).toBeNull();
    const tampered = Buffer.from(JSON.stringify({ ...META, lu: Date.now() })).toString("base64url");
    expect(readSessionMeta(`${tampered}.${value.split(".")[1]}`, SID, SECRET)).toBeNull();
  });

  it("treats the cookie of another session (sid swapped) as absent", () => {
    const value = signSessionMeta(META, SECRET);
    expect(readSessionMeta(value, "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d", SECRET)).toBeNull();
  });

  it.each([null, undefined, "", "a.b.c", "semponto", "e30.x"])("treats %j as absent", (value) => {
    expect(readSessionMeta(value, SID, SECRET)).toBeNull();
  });

  it("refuses a secret shorter than 32 characters (NFR4.7)", () => {
    expect(() => signSessionMeta(META, "curto")).toThrow(SessionMetaSecretError);
    expect(() => readSessionMeta("x", SID, undefined)).toThrow(SessionMetaSecretError);
  });

  it("expires after more than 720 h without use, not at exactly 720 h (BR21.12)", () => {
    const at = (idle: number) =>
      decideSessionMeta({ ...META, lu: NOW.getTime() - idle }, NOW, CURRENT);
    expect(IDLE_LIMIT_MS).toBe(720 * 3_600_000);
    expect(at(IDLE_LIMIT_MS).expired).toBe(false);
    expect(at(IDLE_LIMIT_MS + 1).expired).toBe(true);
  });

  it("rewrites at most once an hour", () => {
    const at = (idle: number) =>
      decideSessionMeta({ ...META, lu: NOW.getTime() - idle }, NOW, CURRENT);
    expect(at(REWRITE_AFTER_MS).rewrite).toBe(false);
    expect(at(REWRITE_AFTER_MS + 1).rewrite).toBe(true);
  });

  it("marks the acceptance pending when the versions are not the current ones (BR21.4)", () => {
    expect(decideSessionMeta(META, NOW, CURRENT).acceptancePending).toBe(false);
    expect(decideSessionMeta({ ...META, pv: null, tv: null }, NOW, CURRENT).acceptancePending).toBe(
      true,
    );
    expect(
      decideSessionMeta(META, NOW, { ...CURRENT, termsVersion: "2027-03-v2" }).acceptancePending,
    ).toBe(true);
  });

  it("starts lu at the sign-in moment, or now when the cookie was lost", () => {
    const signedIn = new Date("2026-12-04T11:00:00.000Z");
    expect(initialLastUse(signedIn, NOW)).toBe(signedIn.getTime());
    expect(initialLastUse(null, NOW)).toBe(NOW.getTime());
    expect(initialLastUse(new Date("2026-12-05T00:00:00.000Z"), NOW)).toBe(NOW.getTime());
  });
});
