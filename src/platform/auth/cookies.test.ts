import { describe, expect, it } from "vitest";
import {
  clearSessionCookies,
  createMemoryCookieJar,
  SESSION_COOKIE_FLAGS,
  SESSION_META_COOKIE,
  sessionCookieOptions,
} from "./cookies";

describe("session cookies (NFR14.1)", () => {
  it("always carry HttpOnly, Secure, SameSite=Lax and Path=/", () => {
    expect(SESSION_COOKIE_FLAGS).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
    expect(
      sessionCookieOptions({
        httpOnly: false,
        secure: false,
        sameSite: "none",
        path: "/x",
        maxAge: 3600,
      }),
    ).toEqual({
      maxAge: 3600,
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
    });
  });

  it("keep the expiry chosen by the auth library", () => {
    const expires = new Date("2026-12-28T00:00:00.000Z");
    expect(sessionCookieOptions({ expires })).toMatchObject({ expires, httpOnly: true });
    expect(sessionCookieOptions()).toEqual(SESSION_COOKIE_FLAGS);
  });

  it("are kept and removed by the memory jar", () => {
    const jar = createMemoryCookieJar([{ name: "a", value: "1" }]);
    jar.set("sb-token", "abc", sessionCookieOptions());
    expect(jar.getAll()).toEqual([
      { name: "a", value: "1" },
      { name: "sb-token", value: "abc" },
    ]);
    jar.set("sb-token", "", { maxAge: 0 });
    expect(jar.getAll()).toEqual([{ name: "a", value: "1" }]);
    expect(jar.written).toHaveLength(2);
  });

  it("clears the auth and session_meta cookies only, with the security flags (BR21.22)", () => {
    const jar = createMemoryCookieJar([
      { name: "sb-ref-auth-token.0", value: "x" },
      { name: "sb-ref-auth-token.1", value: "y" },
      { name: SESSION_META_COOKIE, value: "z" },
      { name: "theme", value: "dark" },
    ]);
    clearSessionCookies(jar);
    expect(jar.getAll()).toEqual([{ name: "theme", value: "dark" }]);
    expect(jar.written).toHaveLength(3);
    for (const cookie of jar.written) {
      expect(cookie.options).toMatchObject({ ...SESSION_COOKIE_FLAGS, maxAge: 0 });
    }
  });

  it("does nothing without session cookies", () => {
    const jar = createMemoryCookieJar([{ name: "theme", value: "light" }]);
    clearSessionCookies(jar);
    expect(jar.written).toEqual([]);
  });
});
