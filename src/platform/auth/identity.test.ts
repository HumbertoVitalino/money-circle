import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { identityFromClient, sessionIdOf } from "./identity";

const PERSON = "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f";
const SESSION_ID = "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d";

function clientWith(claims: Record<string, unknown> | null, error: unknown = null) {
  return {
    auth: { getClaims: async () => ({ data: claims ? { claims } : null, error }) },
  } as unknown as SupabaseClient;
}

const CLAIMS = {
  sub: PERSON,
  role: "authenticated",
  email: "ana@exemplo.com",
  session_id: SESSION_ID,
  user_metadata: { display_name: "Ana" },
};

function tokenWith(payload: unknown): string {
  return `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;
}

describe("identityFromClient (NFR14.15)", () => {
  it("carries the person and the session of the token", async () => {
    expect(await identityFromClient(clientWith(CLAIMS))).toEqual({
      personId: PERSON,
      sessionId: SESSION_ID,
      verifiedEmail: "ana@exemplo.com",
      displayName: "Ana",
    });
  });

  it.each([undefined, "", "not-a-uuid", 42])(
    "fails closed for a token whose session_id is %j",
    async (sessionId) => {
      expect(await identityFromClient(clientWith({ ...CLAIMS, session_id: sessionId }))).toBeNull();
    },
  );

  it("refuses an anonymous or failed validation", async () => {
    expect(await identityFromClient(clientWith({ ...CLAIMS, is_anonymous: true }))).toBeNull();
    expect(await identityFromClient(clientWith(null, new Error("jwt")))).toBeNull();
  });
});

describe("sessionIdOf", () => {
  it("reads the session_id of a freshly issued access token", () => {
    expect(sessionIdOf(tokenWith({ sub: PERSON, session_id: SESSION_ID }))).toBe(SESSION_ID);
  });

  it.each([null, undefined, "", "only-one-part", "h.%%%.s", tokenWith({ session_id: "x" })])(
    "answers null for %j",
    (token) => {
      expect(sessionIdOf(token)).toBeNull();
    },
  );
});
