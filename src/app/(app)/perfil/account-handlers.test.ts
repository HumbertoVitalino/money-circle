import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryCookieJar, SESSION_META_COOKIE } from "@/platform/auth/cookies";
import { SessionRevokedError } from "@/platform/db/errors";
import { fail, ok } from "@/shared-kernel/result";
import { setThemeFormAction } from "./account-actions";
import { handleDeleteAccount, handleSetTheme, handleSignOut } from "./account-handlers";

vi.mock("@/platform/db/server-call", () => ({ withServerCall: vi.fn(async () => {}) }));
vi.mock("@/app/_server/account-use-cases", () => ({ deleteAccountFor: vi.fn() }));

/** The request the theme form reads (intent 261214): its facts and its cookies, in memory. */
const { request, revalidatePath } = vi.hoisted(() => ({
  request: { meta: {} as unknown, jar: {} as unknown },
  revalidatePath: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/app/_server/request", () => ({ requestMeta: async () => request.meta }));
vi.mock("@/platform/auth/next-cookies", () => ({ nextCookieJar: async () => request.jar }));

const ORIGIN = "http://localhost:3000";
const identity = {
  personId: "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f",
  sessionId: "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d",
  verifiedEmail: "ana@exemplo.com",
  displayName: "Ana",
};
const meta = (origin: string | null = ORIGIN) => ({
  origin,
  address: "address",
  correlationId: "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
});
const sessionJar = () =>
  createMemoryCookieJar([
    { name: "sb-127-auth-token", value: "token" },
    { name: SESSION_META_COOKIE, value: "meta" },
    { name: "theme", value: "dark" },
  ]);

function client(signOut = vi.fn(async () => ({ error: null }))) {
  return { client: { auth: { signOut } } as unknown as SupabaseClient, signOut };
}

beforeEach(() => {
  vi.stubEnv("APP_ORIGIN", ORIGIN);
  revalidatePath.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

describe("handleSignOut (F6, BR21.13)", () => {
  it("ends only this device's session and clears the session cookies, keeping the theme", async () => {
    const jar = sessionJar();
    const { client: c, signOut } = client();
    expect(await handleSignOut({ meta: meta(), jar, identity, client: c })).toEqual({
      ok: true,
      value: null,
    });
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(jar.getAll()).toEqual([{ name: "theme", value: "dark" }]);
  });

  it("clears the cookies even when the provider fails", async () => {
    const jar = sessionJar();
    const { client: c } = client(vi.fn(async () => Promise.reject(new Error("down"))));
    expect((await handleSignOut({ meta: meta(), jar, identity, client: c })).ok).toBe(true);
    expect(jar.getAll().map((cookie) => cookie.name)).toEqual(["theme"]);
  });

  it("refuses another origin without effect", async () => {
    const jar = sessionJar();
    const { client: c, signOut } = client();
    const result = await handleSignOut({
      meta: meta("https://evil.example"),
      jar,
      identity,
      client: c,
    });
    expect(result).toMatchObject({ ok: false, kind: "forbidden" });
    expect(signOut).not.toHaveBeenCalled();
    expect(jar.getAll()).toHaveLength(3);
  });
});

describe("handleSetTheme (F7.2, BR21.15)", () => {
  it("keeps the choice in an HttpOnly cookie of this browser for a year", async () => {
    const jar = createMemoryCookieJar();
    expect(await handleSetTheme({ theme: "light" }, { meta: meta(), jar })).toEqual({
      ok: true,
      value: { theme: "light" },
    });
    expect(jar.written[0]).toMatchObject({
      name: "theme",
      value: "light",
      options: { httpOnly: true, secure: true, sameSite: "lax", path: "/" },
    });
  });

  it("refuses a value outside the three themes", async () => {
    const jar = createMemoryCookieJar();
    const result = await handleSetTheme({ theme: "sepia" }, { meta: meta(), jar });
    expect(result).toMatchObject({ ok: false, kind: "validation" });
    expect(jar.written).toEqual([]);
  });

  it("refuses another origin", async () => {
    const jar = createMemoryCookieJar();
    const result = await handleSetTheme({ theme: "dark" }, { meta: meta(null), jar });
    expect(result).toMatchObject({ ok: false, kind: "forbidden" });
  });
});

describe("setThemeFormAction, the button without JavaScript (intent 261214, FR4.2, NFR9)", () => {
  const send = async (origin: string | null, fields: Record<string, string | Blob>) => {
    const jar = createMemoryCookieJar();
    request.meta = meta(origin);
    request.jar = jar;
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    await setThemeFormAction(form);
    return jar.written;
  };

  it("keeps the posted choice in the cookie, without a session, and renders the page again", async () => {
    const written = await send(ORIGIN, { theme: "dark" });
    expect(written).toEqual([
      expect.objectContaining({
        name: "theme",
        value: "dark",
        options: expect.objectContaining({ httpOnly: true, secure: true, sameSite: "lax" }),
      }),
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it.each([null, "null", "https://evil.example"])("refuses the origin %s", async (origin) => {
    expect(await send(origin, { theme: "dark" })).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("refuses an unknown value, a file and an empty form", async () => {
    expect(await send(ORIGIN, { theme: "sepia" })).toEqual([]);
    expect(await send(ORIGIN, { theme: new Blob(["dark"]) })).toEqual([]);
    expect(await send(ORIGIN, {})).toEqual([]);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("handleDeleteAccount (F8; BR21.16–BR21.18)", () => {
  it("deletes and clears this browser's session cookies", async () => {
    const jar = sessionJar();
    const deleteFor = vi.fn(async () => ok({ deleted: true }));
    const result = await handleDeleteAccount(
      { confirmation: "EXCLUIR" },
      { meta: meta(), jar, identity, deleteFor },
    );
    expect(result).toEqual({ ok: true, value: { deleted: true } });
    expect(deleteFor).toHaveBeenCalledWith(identity, { confirmation: "EXCLUIR" });
    expect(jar.getAll().map((cookie) => cookie.name)).toEqual(["theme"]);
  });

  it("answers a missing confirmation without deleting nor clearing cookies", async () => {
    const jar = sessionJar();
    const deleteFor = vi.fn(async () =>
      fail("VALIDATION", "account.confirmationRequired", [
        { field: "confirmation", reason: "account.confirmationRequired" },
      ]),
    );
    const result = await handleDeleteAccount(
      { confirmation: "excluir" },
      { meta: meta(), jar, identity, deleteFor },
    );
    expect(result).toMatchObject({ ok: false, kind: "validation" });
    expect(jar.getAll()).toHaveLength(3);
  });

  it("treats a revoked session as ended and clears the cookies (NFR14.15)", async () => {
    const jar = sessionJar();
    const deleteFor = vi.fn(async () => Promise.reject(new SessionRevokedError()));
    const result = await handleDeleteAccount(
      { confirmation: "EXCLUIR" },
      { meta: meta(), jar, identity, deleteFor },
    );
    expect(result).toMatchObject({ ok: false, reason: "session_revoked" });
    expect(jar.getAll().map((cookie) => cookie.name)).toEqual(["theme"]);
  });

  it("answers an unexpected failure with the deletion message and its correlation id", async () => {
    const jar = sessionJar();
    const deleteFor = vi.fn(async () => Promise.reject(new Error("db down")));
    const result = await handleDeleteAccount(
      { confirmation: "EXCLUIR" },
      { meta: meta(), jar, identity, deleteFor },
    );
    expect(result).toMatchObject({
      ok: false,
      kind: "unexpected",
      message: "Não foi possível excluir sua conta. Nada foi apagado. Tente de novo.",
    });
    expect(jar.getAll()).toHaveLength(3);
  });

  it("refuses without session or from another origin, deleting nothing", async () => {
    const deleteFor = vi.fn();
    expect(
      await handleDeleteAccount(
        { confirmation: "EXCLUIR" },
        { meta: meta(), jar: sessionJar(), identity: null, deleteFor },
      ),
    ).toMatchObject({ ok: false, kind: "unauthenticated" });
    expect(
      await handleDeleteAccount(
        { confirmation: "EXCLUIR" },
        { meta: meta("https://evil.example"), jar: sessionJar(), identity, deleteFor },
      ),
    ).toMatchObject({ ok: false, kind: "forbidden" });
    expect(deleteFor).not.toHaveBeenCalled();
  });
});
