import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SessionRevokedError } from "@/platform/db/errors";
import { handleExport, SESSION_ENDED_TEXT } from "./export-handler";

const ORIGIN = "http://localhost:3000";
const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const identity = {
  personId: "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f",
  sessionId: "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d",
  verifiedEmail: "ana@exemplo.com",
  displayName: "Ana",
};

beforeEach(() => {
  vi.stubEnv("APP_ORIGIN", ORIGIN);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /perfil/exportar with a revoked session (BR21.22)", () => {
  it("answers 401 'Sua sessão terminou' and clears only the session cookies", async () => {
    const report = vi.fn(async () => {});
    const run = vi.fn(async () => {
      throw new SessionRevokedError();
    });
    const response = await handleExport(
      {
        origin: ORIGIN,
        identity,
        correlationId: CORRELATION,
        cookies: [
          { name: "sb-ref-auth-token.0", value: "a" },
          { name: "session_meta", value: "b" },
          { name: "theme", value: "dark" },
        ],
      },
      { run, report },
    );
    expect(run).toHaveBeenCalledWith(
      identity,
      expect.objectContaining({ correlationId: CORRELATION }),
    );
    expect(response.status).toBe(401);
    expect(await response.text()).toBe(SESSION_ENDED_TEXT);
    const cleared = response.headers.getSetCookie();
    expect(cleared).toEqual([
      "sb-ref-auth-token.0=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax",
      "session_meta=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax",
    ]);
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({ outcome: "UNAUTHENTICATED", count: 0 }),
    );
  });

  it("keeps 500 for any other failure", async () => {
    const response = await handleExport(
      { origin: ORIGIN, identity, correlationId: CORRELATION },
      {
        run: async () => {
          throw new TypeError("boom");
        },
        report: async () => {},
      },
    );
    expect(response.status).toBe(500);
    expect(response.headers.getSetCookie()).toEqual([]);
  });
});
