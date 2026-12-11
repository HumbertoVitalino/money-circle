import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryCookieJar, SESSION_META_COOKIE } from "@/platform/auth/cookies";
import { handleContinueRecovery } from "./recovery-link";

const ORIGIN = "http://localhost:3000";
const TOKEN = "pkce_0123456789abcdef0123456789abcdef";
const meta = (origin: string | null = ORIGIN) => ({
  origin,
  address: "address",
  correlationId: "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
});

beforeEach(() => vi.stubEnv("APP_ORIGIN", ORIGIN));
afterEach(() => vi.unstubAllEnvs());

function deps(
  verify: () => Promise<unknown>,
  links: { wasUsed?: () => Promise<boolean>; markUsed?: () => Promise<void> } = {},
) {
  const markUsed = vi.fn(links.markUsed ?? (async () => undefined));
  const wasUsed = vi.fn(links.wasUsed ?? (async () => false));
  const report = vi.fn();
  return {
    jar: createMemoryCookieJar([{ name: SESSION_META_COOKIE, value: "old" }]),
    meta: meta(),
    client: { auth: { verifyOtp: vi.fn(verify) } } as unknown as SupabaseClient,
    links: { markUsed, wasUsed },
    report,
  };
}

const accepted = async () => ({ data: { session: {} }, error: null });
const refused = async () => ({
  data: { session: null },
  error: { status: 403, code: "otp_expired" },
});

describe("handleContinueRecovery (F4.3, BR21.10)", () => {
  it("spends the link, marks it used and opens Criar nova senha", async () => {
    const d = deps(accepted);
    expect(await handleContinueRecovery({ tokenHash: TOKEN }, d)).toEqual({
      kind: "continue",
      redirectTo: "/nova-senha",
    });
    expect(d.links.markUsed).toHaveBeenCalledWith(TOKEN);
    expect(d.jar.getAll()).toEqual([]);
  });

  it("still continues when the mark cannot be written, and reports it", async () => {
    const d = deps(accepted, { markUsed: async () => Promise.reject(new Error("db")) });
    expect((await handleContinueRecovery({ tokenHash: TOKEN }, d)).kind).toBe("continue");
    expect(d.report).toHaveBeenCalledWith("recovery_mark_failed");
  });

  it("answers 'já foi usado' for a link with the mark", async () => {
    const d = deps(refused, { wasUsed: async () => true });
    expect(await handleContinueRecovery({ tokenHash: TOKEN }, d)).toEqual({ kind: "used" });
  });

  it("answers 'expirou' for a refused link without the mark, or when the mark cannot be read", async () => {
    expect(await handleContinueRecovery({ tokenHash: TOKEN }, deps(refused))).toEqual({
      kind: "expired",
    });
    const unreadable = deps(refused, { wasUsed: async () => Promise.reject(new Error("db")) });
    expect(await handleContinueRecovery({ tokenHash: TOKEN }, unreadable)).toEqual({
      kind: "expired",
    });
  });

  it("answers unavailable when the provider fails, without reading the mark", async () => {
    const down = deps(async () => ({ data: { session: null }, error: { status: 503 } }));
    expect(await handleContinueRecovery({ tokenHash: TOKEN }, down)).toEqual({
      kind: "unavailable",
    });
    expect(down.links.wasUsed).not.toHaveBeenCalled();
    const thrown = deps(async () => Promise.reject(new Error("network")));
    expect(await handleContinueRecovery({ tokenHash: TOKEN }, thrown)).toEqual({
      kind: "unavailable",
    });
  });

  it("treats a malformed token as expired and another origin as forbidden, calling nothing", async () => {
    const d = deps(accepted);
    expect(await handleContinueRecovery({ tokenHash: "<script>" }, d)).toEqual({ kind: "expired" });
    expect(await handleContinueRecovery({ tokenHash: 42 }, d)).toEqual({ kind: "expired" });
    expect(
      await handleContinueRecovery(
        { tokenHash: TOKEN },
        { ...d, meta: meta("https://evil.example") },
      ),
    ).toEqual({ kind: "forbidden" });
    expect(d.links.markUsed).not.toHaveBeenCalled();
  });
});
