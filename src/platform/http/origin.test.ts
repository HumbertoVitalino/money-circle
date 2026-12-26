import { afterEach, describe, expect, it, vi } from "vitest";
import {
  appOrigin,
  assertSameOrigin,
  ForbiddenOriginError,
  isSafeMethod,
  isSameOrigin,
} from "./origin";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("origin check (NFR14.2)", () => {
  it("accepts only the application's own origin", () => {
    vi.stubEnv("APP_ORIGIN", "https://orcabeto.vercel.app");
    expect(isSameOrigin("https://orcabeto.vercel.app")).toBe(true);
    expect(appOrigin()).toBe("https://orcabeto.vercel.app");
  });

  it.each([
    null,
    undefined,
    "",
    "null",
    "https://evil.example",
    "http://orcabeto.vercel.app",
    "https://orcabeto.vercel.app.evil.example",
    "https://orcabeto.vercel.app:8443",
    "not a url",
  ])("refuses %j", (origin) => {
    expect(isSameOrigin(origin, "https://orcabeto.vercel.app")).toBe(false);
  });

  it("throws a 403 error with no effect when the origin differs", () => {
    expect(() => assertSameOrigin("https://evil.example", "https://orcabeto.vercel.app")).toThrow(
      ForbiddenOriginError,
    );
    expect(new ForbiddenOriginError().status).toBe(403);
    expect(() =>
      assertSameOrigin("https://orcabeto.vercel.app", "https://orcabeto.vercel.app"),
    ).not.toThrow();
  });

  it("fails when APP_ORIGIN is not configured", () => {
    vi.stubEnv("APP_ORIGIN", "");
    expect(() => appOrigin()).toThrow("APP_ORIGIN");
  });

  it("treats only GET, HEAD and OPTIONS as safe methods", () => {
    expect(isSafeMethod("get")).toBe(true);
    expect(isSafeMethod("HEAD")).toBe(true);
    expect(isSafeMethod("POST")).toBe(false);
    expect(isSafeMethod("DELETE")).toBe(false);
  });
});
