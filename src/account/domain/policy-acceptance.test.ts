import { describe, expect, it } from "vitest";
import {
  ACCEPTANCE_REASONS,
  acceptanceFromSignup,
  acceptanceOnContinue,
  acceptsCurrent,
  needsAcceptance,
  signupAcceptanceFor,
  signupAcceptanceFromMetadata,
  signupAcceptanceToMetadata,
} from "./policy-acceptance";

const CURRENT = { policyVersion: "2026-12-v1", termsVersion: "2026-12-v1" };
const NOW = new Date("2026-12-04T12:00:00.000Z");

describe("policy acceptance (BR21.2–BR21.5, BR21.25)", () => {
  it("lets in only who accepted both current versions (BR21.4)", () => {
    expect(acceptsCurrent(CURRENT, CURRENT)).toBe(true);
    expect(needsAcceptance(null, CURRENT)).toBe(true);
    expect(needsAcceptance({ ...CURRENT, policyVersion: "2026-01-v0" }, CURRENT)).toBe(true);
    expect(needsAcceptance({ ...CURRENT, termsVersion: "2026-01-v0" }, CURRENT)).toBe(true);
    expect(needsAcceptance(CURRENT, CURRENT)).toBe(false);
  });

  it("refuses the sign-up without the ticked box, with the server check (BR21.2)", () => {
    for (const accepted of [false, undefined, "on", "true", 1]) {
      expect(signupAcceptanceFor(accepted, CURRENT, NOW)).toEqual({
        ok: false,
        error: {
          code: "VALIDATION",
          reason: ACCEPTANCE_REASONS.required,
          fields: [{ field: "accepted", reason: ACCEPTANCE_REASONS.required }],
        },
      });
    }
    expect(signupAcceptanceFor(true, CURRENT, NOW)).toEqual({
      ok: true,
      value: { ...CURRENT, acceptedAt: NOW },
    });
  });

  it("accepts on 'Continuar' exactly the versions shown, as before-you-start (BR21.3)", () => {
    expect(acceptanceOnContinue({ ...CURRENT, accepted: true }, CURRENT, NOW)).toEqual({
      ok: true,
      value: { ...CURRENT, acceptedAt: NOW, channel: "before-you-start" },
    });
  });

  it("refuses 'Continuar' without writing when the version changed with the screen open", () => {
    const stale = { policyVersion: "2026-01-v0", termsVersion: "2026-12-v1", accepted: true };
    expect(acceptanceOnContinue(stale, CURRENT, NOW)).toMatchObject({
      ok: false,
      error: { code: "CONFLICT", reason: ACCEPTANCE_REASONS.versionChanged },
    });
    expect(acceptanceOnContinue({ ...CURRENT, accepted: false }, CURRENT, NOW)).toMatchObject({
      ok: false,
      error: { code: "VALIDATION" },
    });
  });

  it("turns the form's acceptance into the activation's, with the form's moment (BR21.3)", () => {
    const signedUpAt = new Date("2026-12-03T10:00:00.000Z");
    expect(acceptanceFromSignup({ ...CURRENT, acceptedAt: signedUpAt }, CURRENT)).toEqual({
      ...CURRENT,
      acceptedAt: signedUpAt,
      channel: "signup-form",
    });
  });

  it("drops a form acceptance of old versions or none: 'Antes de começar' (BR21.4)", () => {
    expect(acceptanceFromSignup(null, CURRENT)).toBeNull();
    expect(
      acceptanceFromSignup({ ...CURRENT, termsVersion: "2026-01-v0", acceptedAt: NOW }, CURRENT),
    ).toBeNull();
  });

  it("round-trips the form's acceptance through user_metadata", () => {
    const metadata = signupAcceptanceToMetadata({ ...CURRENT, acceptedAt: NOW });
    expect(metadata).toEqual({
      accepted_policy_version: "2026-12-v1",
      accepted_terms_version: "2026-12-v1",
      accepted_at: "2026-12-04T12:00:00.000Z",
    });
    expect(signupAcceptanceFromMetadata({ ...metadata, display_name: "Ana" })).toEqual({
      ...CURRENT,
      acceptedAt: NOW,
    });
  });

  it.each([
    null,
    "x",
    {},
    { accepted_policy_version: "v1", accepted_terms_version: "v1" },
    { accepted_policy_version: "v1", accepted_terms_version: "v1", accepted_at: "não" },
    {
      accepted_policy_version: "a b",
      accepted_terms_version: "v1",
      accepted_at: NOW.toISOString(),
    },
    { accepted_policy_version: 1, accepted_terms_version: "v1", accepted_at: NOW.toISOString() },
  ])("reads %j from user_metadata as no acceptance", (metadata) => {
    expect(signupAcceptanceFromMetadata(metadata)).toBeNull();
  });
});
