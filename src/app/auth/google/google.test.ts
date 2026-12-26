import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INVITE_COOKIE } from "@/app/convite/invite-cookie";
import { createMemoryCookieJar, SESSION_META_COOKIE } from "@/platform/auth/cookies";
import { finishGoogle, GOOGLE_FAILED_PATH, startGoogle } from "./google";

const ORIGIN = "http://localhost:3000";

beforeEach(() => vi.stubEnv("APP_ORIGIN", ORIGIN));
afterEach(() => vi.unstubAllEnvs());

function authClient(auth: Record<string, unknown>) {
  return { auth } as unknown as SupabaseClient;
}

describe("startGoogle (F2.1, BR21.6)", () => {
  it("starts PKCE with the return address of this app and goes to the provider", async () => {
    const signInWithOAuth = vi.fn(async () => ({
      data: { url: "https://accounts.example/authorize?x=1" },
      error: null,
    }));
    const outcome = await startGoogle({
      jar: createMemoryCookieJar(),
      client: authClient({ signInWithOAuth }),
    });
    expect(outcome).toEqual({
      kind: "redirect",
      to: "https://accounts.example/authorize?x=1",
      outcome: "ok",
    });
    expect(signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: `${ORIGIN}/auth/google/retorno`, skipBrowserRedirect: true },
    });
  });

  it("goes back to Entrar with the failure notice when the provider refuses", async () => {
    const signInWithOAuth = vi.fn(async () => ({ data: { url: null }, error: new Error("off") }));
    const outcome = await startGoogle({
      jar: createMemoryCookieJar(),
      client: authClient({ signInWithOAuth }),
    });
    expect(outcome.to).toBe(GOOGLE_FAILED_PATH);
  });

  it("never follows an insecure provider address", async () => {
    const signInWithOAuth = vi.fn(async () => ({
      data: { url: "http://evil.example/authorize" },
      error: null,
    }));
    const outcome = await startGoogle({
      jar: createMemoryCookieJar(),
      client: authClient({ signInWithOAuth }),
    });
    expect(outcome.to).toBe(GOOGLE_FAILED_PATH);
  });
});

describe("finishGoogle (F2.2–F2.4; BR21.7, BR21.8, BR21.25)", () => {
  it("exchanges the code, drops session_meta and goes to Início without activating", async () => {
    const jar = createMemoryCookieJar([{ name: SESSION_META_COOKIE, value: "old" }]);
    const exchangeCodeForSession = vi.fn(async () => ({ data: { session: {} }, error: null }));
    const outcome = await finishGoogle(
      { code: "abcdefgh1234", error: null },
      { jar, client: authClient({ exchangeCodeForSession }) },
    );
    expect(outcome).toEqual({ kind: "redirect", to: "/painel", outcome: "ok" });
    expect(jar.getAll()).toEqual([]);
  });

  // Regression (intent 261220, FR4.2, NFR4): the invitation was lost when the person it was sent to
  // entered with Google, because the return always went to the panel and nothing read the cookie.
  it("goes back to the open invitation, which stays in its cookie (FR4.2)", async () => {
    const invitation = { name: INVITE_COOKIE, value: "c".repeat(43) };
    const jar = createMemoryCookieJar([invitation]);
    const exchangeCodeForSession = vi.fn(async () => ({ data: { session: {} }, error: null }));
    const outcome = await finishGoogle(
      { code: "abcdefgh1234", error: null },
      { jar, client: authClient({ exchangeCodeForSession }) },
    );
    expect(outcome).toEqual({ kind: "redirect", to: "/convite", outcome: "ok" });
    expect(jar.getAll()).toEqual([invitation]);
  });

  it("goes back to Entrar without a message when the person cancelled", async () => {
    const exchangeCodeForSession = vi.fn();
    const outcome = await finishGoogle(
      { code: null, error: "access_denied" },
      { jar: createMemoryCookieJar(), client: authClient({ exchangeCodeForSession }) },
    );
    expect(outcome).toMatchObject({ to: "/entrar", outcome: "CANCELLED" });
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("shows the failure notice for a missing or malformed code", async () => {
    for (const code of [null, "x", "has spaces in it"]) {
      const outcome = await finishGoogle(
        { code, error: null },
        { jar: createMemoryCookieJar(), client: authClient({}) },
      );
      expect(outcome.to).toBe(GOOGLE_FAILED_PATH);
    }
  });

  it("shows the failure notice when the exchange fails or throws", async () => {
    const refused = vi.fn(async () => ({ data: { session: null }, error: new Error("bad") }));
    const thrown = vi.fn(async () => Promise.reject(new Error("network")));
    for (const exchangeCodeForSession of [refused, thrown]) {
      const outcome = await finishGoogle(
        { code: "abcdefgh1234", error: null },
        { jar: createMemoryCookieJar(), client: authClient({ exchangeCodeForSession }) },
      );
      expect(outcome.to).toBe(GOOGLE_FAILED_PATH);
    }
  });
});
