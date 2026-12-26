import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readSessionMeta, signSessionMeta } from "@/account/domain/session-meta";
import { INVITE_COOKIE } from "@/app/convite/invite-cookie";
import { SESSION_META_COOKIE } from "@/platform/auth/cookies";
import { SessionRevokedError } from "@/platform/db/errors";
import { handleProxy, proxy, type ProxyDeps } from "./proxy";

const ORIGIN = "http://localhost:3000";

beforeEach(() => {
  vi.stubEnv("APP_ORIGIN", ORIGIN);
  // No request reaches this address: without session cookies there is nothing to validate.
  vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:9");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
  // U7: a missing secret fails loud on the pages that need a session (security-design §2).
  vi.stubEnv("SESSION_META_SECRET", "t".repeat(64));
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("proxy", () => {
  it("refuses a data-changing request from another origin with 403 (NFR14.2)", async () => {
    const response = await proxy(
      new NextRequest(`${ORIGIN}/inicio`, {
        method: "POST",
        headers: { origin: "https://evil.example" },
      }),
    );
    expect(response.status).toBe(403);
    expect(response.headers.get("x-correlation-id")).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("refuses a data-changing request without Origin", async () => {
    const response = await proxy(new NextRequest(`${ORIGIN}/entrar`, { method: "POST" }));
    expect(response.status).toBe(403);
  });

  it("sends a protected page without session to Entrar", async () => {
    const response = await proxy(new NextRequest(`${ORIGIN}/inicio`));
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location") ?? "").pathname).toBe("/entrar");
  });

  it("lets public pages through and returns a fresh correlation id (NFR13.2)", async () => {
    const first = await proxy(new NextRequest(`${ORIGIN}/entrar`));
    const second = await proxy(
      new NextRequest(`${ORIGIN}/entrar`, { method: "POST", headers: { origin: ORIGIN } }),
    );
    expect(first.headers.get("x-middleware-next")).toBe("1");
    expect(first.headers.get("x-correlation-id")).toMatch(/^[0-9a-f-]{36}$/);
    expect(second.headers.get("x-correlation-id")).not.toBe(first.headers.get("x-correlation-id"));
    expect(first.headers.get("x-middleware-request-x-correlation-id")).toBe(
      first.headers.get("x-correlation-id"),
    );
  });

  it("does not look at the session for the health check", async () => {
    const response = await proxy(new NextRequest(`${ORIGIN}/api/saude`));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("handleProxy, U7 (security-design §2; BR21.4, BR21.12)", () => {
  const SECRET = "s".repeat(64);
  const NOW = new Date("2026-12-04T15:00:00Z");
  const HOUR = 3_600_000;
  const person = {
    personId: "11111111-1111-4111-8111-111111111111",
    sessionId: "22222222-2222-4222-8222-222222222222",
    verifiedEmail: "ana@exemplo.com",
    displayName: "Ana",
  };
  const ACCEPTED = { policyVersion: "2026-12-v1", termsVersion: "2026-12-v1" };

  function deps(overrides: Partial<ProxyDeps> = {}): ProxyDeps {
    return {
      identityOf: vi.fn(async () => person),
      latestAcceptance: vi.fn(async () => ACCEPTED),
      signOutLocal: vi.fn(async () => undefined),
      secret: () => SECRET,
      now: () => NOW,
      ...overrides,
    };
  }

  function metaCookie(
    lastUse: number,
    versions: { pv: string | null; tv: string | null } = {
      pv: ACCEPTED.policyVersion,
      tv: ACCEPTED.termsVersion,
    },
  ) {
    return `${SESSION_META_COOKIE}=${signSessionMeta({ sid: person.sessionId, ...versions, lu: lastUse }, SECRET)}`;
  }

  function request(
    path: string,
    init: { method?: string; cookie?: string; action?: boolean } = {},
  ) {
    const headers: Record<string, string> = {};
    if (init.cookie) headers.cookie = init.cookie;
    if (init.method && init.method !== "GET") headers.origin = ORIGIN;
    if (init.action) headers["next-action"] = "abc";
    return new NextRequest(`${ORIGIN}${path}`, { method: init.method ?? "GET", headers });
  }

  const location = (response: Response) =>
    new URL(response.headers.get("location") ?? "http://x/").pathname;

  it("reads the acceptance once and writes the signed cookie when there is none", async () => {
    const d = deps();
    const response = await handleProxy(request("/inicio"), d);
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(d.latestAcceptance).toHaveBeenCalledTimes(1);
    const written = response.cookies.get(SESSION_META_COOKIE)?.value ?? "";
    expect(readSessionMeta(written, person.sessionId, SECRET)).toMatchObject({
      pv: ACCEPTED.policyVersion,
      lu: NOW.getTime(),
    });
  });

  it("does not query again with a fresh cookie, nor rewrite it within the hour", async () => {
    const d = deps();
    const response = await handleProxy(
      request("/inicio", { cookie: metaCookie(NOW.getTime() - 10 * 60_000) }),
      d,
    );
    expect(d.latestAcceptance).not.toHaveBeenCalled();
    expect(response.cookies.get(SESSION_META_COOKIE)).toBeUndefined();
  });

  it("rewrites the last use after more than an hour (d)", async () => {
    const response = await handleProxy(
      request("/inicio", { cookie: metaCookie(NOW.getTime() - 2 * HOUR) }),
      deps(),
    );
    const written = response.cookies.get(SESSION_META_COOKIE)?.value ?? "";
    expect(readSessionMeta(written, person.sessionId, SECRET)?.lu).toBe(NOW.getTime());
  });

  it("signs out on this device after 30 idle days, before validating the token (BR21.12)", async () => {
    const d = deps();
    const response = await handleProxy(
      request("/inicio", { cookie: metaCookie(NOW.getTime() - 721 * HOUR) }),
      d,
    );
    expect(location(response)).toBe("/entrar");
    expect(d.signOutLocal).toHaveBeenCalledTimes(1);
    expect(d.identityOf).not.toHaveBeenCalled();
    expect(response.cookies.get(SESSION_META_COOKIE)?.value).toBe("");
  });

  it("still clears the cookies when the provider's sign-out fails", async () => {
    const response = await handleProxy(
      request("/inicio", { cookie: metaCookie(NOW.getTime() - 721 * HOUR) }),
      deps({ signOutLocal: vi.fn(async () => Promise.reject(new Error("down"))) }),
    );
    expect(location(response)).toBe("/entrar");
    expect(response.cookies.get(SESSION_META_COOKIE)?.value).toBe("");
  });

  it("sends a protected page to Antes de começar without the current acceptance (BR21.4)", async () => {
    const response = await handleProxy(
      request("/perfil"),
      deps({ latestAcceptance: vi.fn(async () => null) }),
    );
    expect(location(response)).toBe("/antes-de-comecar");
  });

  it("protects VR/VA like the other pages: no session goes to Entrar, no acceptance to Antes de começar (intent 261206, U7)", async () => {
    const signedOut = await proxy(new NextRequest(`${ORIGIN}/vr-va`));
    expect(signedOut.status).toBe(307);
    expect(new URL(signedOut.headers.get("location") ?? "").pathname).toBe("/entrar");
    const pending = await handleProxy(
      request("/vr-va"),
      deps({ latestAcceptance: vi.fn(async () => null) }),
    );
    expect(location(pending)).toBe("/antes-de-comecar");
  });

  describe.each([
    "/cartoes",
    "/cartoes/33333333-3333-4333-8333-333333333333/fatura",
    "/investimentos",
    "/admin",
  ])("protects %s like the other pages (intent 261213, FR1.1, FR1.2, FR3.1)", (path) => {
    it("without a session goes to Entrar", async () => {
      const signedOut = await proxy(new NextRequest(`${ORIGIN}${path}`));
      expect(signedOut.status).toBe(307);
      expect(new URL(signedOut.headers.get("location") ?? "").pathname).toBe("/entrar");
    });

    it("with a pending acceptance goes to Antes de começar", async () => {
      const pending = await handleProxy(
        request(path),
        deps({ latestAcceptance: vi.fn(async () => null) }),
      );
      expect(location(pending)).toBe("/antes-de-comecar");
    });

    it("ends a session idle for more than 30 days and goes to Entrar", async () => {
      const d = deps();
      const idle = await handleProxy(
        request(path, { cookie: metaCookie(NOW.getTime() - 721 * HOUR) }),
        d,
      );
      expect(location(idle)).toBe("/entrar");
      expect(d.signOutLocal).toHaveBeenCalledTimes(1);
      expect(idle.cookies.get(SESSION_META_COOKIE)?.value).toBe("");
    });

    it("marks its Server Actions pending while the acceptance is pending", async () => {
      const action = await handleProxy(
        request(path, { method: "POST", action: true }),
        deps({ latestAcceptance: vi.fn(async () => null) }),
      );
      expect(action.headers.get("x-middleware-request-x-acceptance-pending")).toBe("1");
    });

    it("lets the page through with a session and the current acceptance", async () => {
      const open = await handleProxy(request(path), deps());
      expect(open.headers.get("x-middleware-next")).toBe("1");
    });
  });

  it("lets a Server Action through marked pending, and refuses other writes with 403", async () => {
    const d = deps({ latestAcceptance: vi.fn(async () => null) });
    const action = await handleProxy(request("/inicio", { method: "POST", action: true }), d);
    expect(action.headers.get("x-middleware-next")).toBe("1");
    expect(action.headers.get("x-middleware-request-x-acceptance-pending")).toBe("1");

    const form = await handleProxy(request("/perfil/exportar", { method: "POST" }), d);
    expect(form.status).toBe(403);
  });

  it("never trusts an acceptance-pending header sent by the browser", async () => {
    const forged = new NextRequest(`${ORIGIN}/inicio`, {
      method: "POST",
      headers: { origin: ORIGIN, "next-action": "abc", "x-acceptance-pending": "1" },
    });
    const response = await handleProxy(forged, deps());
    expect(response.headers.get("x-middleware-request-x-acceptance-pending")).toBeNull();
  });

  it("sends Antes de começar to the panel once the acceptance is current (intent 261206, U4)", async () => {
    const response = await handleProxy(request("/antes-de-comecar"), deps());
    expect(location(response)).toBe("/painel");
  });

  it("sends Antes de começar back to an open invitation (regression, intent 261220, FR4.2)", async () => {
    const cookie = `${INVITE_COOKIE}=${"c".repeat(43)}`;
    const response = await handleProxy(request("/antes-de-comecar", { cookie }), deps());
    expect(location(response)).toBe("/convite");
    // While the acceptance is pending the texts come first, and the invitation stays.
    const pending = await handleProxy(
      request("/antes-de-comecar", { cookie }),
      deps({ latestAcceptance: vi.fn(async () => null) }),
    );
    expect(pending.headers.get("x-middleware-next")).toBe("1");
    expect(pending.cookies.get(INVITE_COOKIE)).toBeUndefined();
  });

  it("lets Antes de começar open while the acceptance is pending", async () => {
    const response = await handleProxy(
      request("/antes-de-comecar"),
      deps({ latestAcceptance: vi.fn(async () => null) }),
    );
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends a session-only page without session to Entrar", async () => {
    const response = await handleProxy(
      request("/nova-senha"),
      deps({ identityOf: vi.fn(async () => null) }),
    );
    expect(location(response)).toBe("/entrar");
  });

  it("ignores a cookie of another session and reads the acceptance again", async () => {
    const d = deps();
    const other = `${SESSION_META_COOKIE}=${signSessionMeta(
      { sid: "33333333-3333-4333-8333-333333333333", pv: null, tv: null, lu: NOW.getTime() },
      SECRET,
    )}`;
    await handleProxy(request("/inicio", { cookie: other }), d);
    expect(d.latestAcceptance).toHaveBeenCalledTimes(1);
  });

  it("goes to Entrar when the session was revoked during the acceptance query", async () => {
    const revoked = new SessionRevokedError();
    const response = await handleProxy(
      request("/inicio"),
      deps({ latestAcceptance: vi.fn(async () => Promise.reject(revoked)) }),
    );
    expect(location(response)).toBe("/entrar");
  });

  it("lets the page answer when the database is unavailable", async () => {
    const response = await handleProxy(
      request("/inicio"),
      deps({ latestAcceptance: vi.fn(async () => Promise.reject(new Error("ECONNREFUSED"))) }),
    );
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
