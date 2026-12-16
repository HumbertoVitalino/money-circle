import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryCookieJar } from "@/platform/auth/cookies";
import { handleRequestRecovery } from "./recovery-handlers";

const ORIGIN = "http://localhost:3000";
const SENT = "Se houver uma conta com este email, enviamos um link para criar uma nova senha.";
const meta = (origin: string | null = ORIGIN) => ({
  origin,
  address: "address",
  correlationId: "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
});

beforeEach(() => vi.stubEnv("APP_ORIGIN", ORIGIN));
afterEach(() => vi.unstubAllEnvs());

function deps(
  options: { allowed?: boolean; error?: { code?: string; status?: number } | null } = {},
) {
  const resetPasswordForEmail = vi.fn(async () => ({ data: {}, error: options.error ?? null }));
  const report = vi.fn();
  return {
    jar: createMemoryCookieJar(),
    meta: meta(),
    limiter: { allowRecovery: vi.fn(async () => options.allowed ?? true) },
    client: { auth: { resetPasswordForEmail } } as unknown as SupabaseClient,
    report,
    resetPasswordForEmail,
  };
}

describe("handleRequestRecovery (F4.2; BR21.9, BR21.20)", () => {
  it("sends the link to /auth/recuperar and answers the neutral message", async () => {
    const d = deps();
    const state = await handleRequestRecovery({ email: "ana@exemplo.com" }, d);
    expect(state).toEqual({ status: "sent", message: SENT, values: { email: "ana@exemplo.com" } });
    expect(d.resetPasswordForEmail).toHaveBeenCalledWith("ana@exemplo.com", {
      redirectTo: `${ORIGIN}/auth/recuperar`,
    });
  });

  it("answers the same when the limit was reached, without sending", async () => {
    const d = deps({ allowed: false });
    const state = await handleRequestRecovery({ email: "ana@exemplo.com" }, d);
    expect(state.message).toBe(SENT);
    expect(d.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("answers the same when the provider fails, reporting only the error code", async () => {
    const d = deps({ error: { code: "over_email_send_rate_limit", status: 429 } });
    const state = await handleRequestRecovery({ email: "ana@exemplo.com" }, d);
    expect(state.message).toBe(SENT);
    expect(d.report).toHaveBeenCalledWith("over_email_send_rate_limit");
    expect(JSON.stringify(d.report.mock.calls)).not.toContain("ana@");
  });

  it("asks for a valid email before anything else", async () => {
    const d = deps();
    const state = await handleRequestRecovery({ email: "ana@" }, d);
    expect(state).toMatchObject({
      status: "invalid",
      fieldErrors: { email: "Digite um email válido" },
    });
    expect(d.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("refuses another origin without sending", async () => {
    const d = { ...deps(), meta: meta("https://evil.example") };
    const state = await handleRequestRecovery({ email: "ana@exemplo.com" }, d);
    expect(state.status).toBe("forbidden");
    expect(d.resetPasswordForEmail).not.toHaveBeenCalled();
  });
});
