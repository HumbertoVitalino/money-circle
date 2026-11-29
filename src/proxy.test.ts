import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { proxy } from "./proxy";

const ORIGIN = "http://localhost:3000";

beforeEach(() => {
  vi.stubEnv("APP_ORIGIN", ORIGIN);
  // No request reaches this address: without session cookies there is nothing to validate.
  vi.stubEnv("SUPABASE_URL", "http://127.0.0.1:9");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test");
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
