import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryCookieJar } from "@/platform/auth/cookies";
import { handleSavePassword, SAME_PASSWORD_MESSAGE } from "./new-password";

const ORIGIN = "http://localhost:3000";
const meta = (origin: string | null = ORIGIN) => ({
  origin,
  address: "address",
  correlationId: "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d",
});

beforeEach(() => vi.stubEnv("APP_ORIGIN", ORIGIN));
afterEach(() => vi.unstubAllEnvs());

function deps(
  options: {
    update?: { code?: string } | null;
    others?: unknown;
    session?: boolean;
    origin?: string | null;
  } = {},
) {
  const updateUser = vi.fn(async () => ({ data: {}, error: options.update ?? null }));
  const signOut = vi.fn(async () => ({ error: options.others ?? null }));
  return {
    jar: createMemoryCookieJar(),
    meta: meta(options.origin === undefined ? ORIGIN : options.origin),
    client: { auth: { updateUser, signOut } } as unknown as SupabaseClient,
    hasSession: async () => options.session ?? true,
    updateUser,
    signOut,
  };
}

describe("handleSavePassword (F4.4; BR1.2, BR21.11)", () => {
  it("saves the new password and signs out only the other devices", async () => {
    const d = deps();
    expect(await handleSavePassword({ password: "novaSenha1" }, d)).toEqual({
      status: "saved",
      message: "Senha alterada.",
    });
    expect(d.updateUser).toHaveBeenCalledWith({ password: "novaSenha1" });
    expect(d.signOut).toHaveBeenCalledWith({ scope: "others" });
  });

  it("asks for a valid password before calling the provider", async () => {
    const d = deps();
    const state = await handleSavePassword({ password: "curta" }, d);
    expect(state.status).toBe("invalid");
    expect(state.fieldErrors?.password).toContain("8 caracteres");
    expect(d.updateUser).not.toHaveBeenCalled();
  });

  it("asks for a different password when it is the current one", async () => {
    const state = await handleSavePassword(
      { password: "novaSenha1" },
      deps({ update: { code: "same_password" } }),
    );
    expect(state).toEqual({ status: "invalid", fieldErrors: { password: SAME_PASSWORD_MESSAGE } });
  });

  it("answers unavailable when saving or signing out the others fails", async () => {
    expect(
      (
        await handleSavePassword(
          { password: "novaSenha1" },
          deps({ update: { code: "unexpected" } }),
        )
      ).status,
    ).toBe("unavailable");
    expect(
      (await handleSavePassword({ password: "novaSenha1" }, deps({ others: new Error("x") })))
        .status,
    ).toBe("unavailable");
  });

  it("refuses without the recovery session and from another origin", async () => {
    const signedOut = deps({ session: false });
    expect((await handleSavePassword({ password: "novaSenha1" }, signedOut)).status).toBe(
      "unauthenticated",
    );
    expect(signedOut.updateUser).not.toHaveBeenCalled();
    const evil = deps({ origin: "https://evil.example" });
    expect((await handleSavePassword({ password: "novaSenha1" }, evil)).status).toBe("forbidden");
    expect(evil.updateUser).not.toHaveBeenCalled();
  });
});
