import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  chooseUsageFor,
  createFirstOrganizerFor,
  dismissFirstStepsFor,
} from "@/app/_server/onboarding-use-cases";
import { ok, validation } from "@/shared-kernel/result";
import {
  handleChooseUsage,
  handleCreateFirstOrganizer,
  handleDismissFirstSteps,
} from "./onboarding-handlers";

// Intent 261220 (FR1.2, FR5.4, FR5.6): the choice of use and the dismissed card, server side.
vi.mock("@/app/_server/onboarding-use-cases", () => ({
  ONBOARDING_ROUTES: { chooseUsage: "first_steps.choose", dismiss: "first_steps.dismiss" },
  chooseUsageFor: vi.fn(),
  createFirstOrganizerFor: vi.fn(),
  dismissFirstStepsFor: vi.fn(),
}));
vi.mock("@/platform/db/server-call", () => ({ withServerCall: vi.fn(async () => {}) }));

const ORIGIN = "http://localhost:3000";
const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const identity = {
  personId: "6f1f5a0e-1c2b-4c3d-9e8f-0a1b2c3d4e5f",
  sessionId: "1a2b3c4d-5e6f-4a1b-8c2d-3e4f5a6b7c8d",
  verifiedEmail: "ana@exemplo.com",
  displayName: "Ana",
};
const deps = (overrides: { origin?: string; signedOut?: boolean } = {}) => ({
  meta: {
    origin: overrides.origin ?? ORIGIN,
    address: "address",
    correlationId: CORRELATION,
  },
  identity: overrides.signedOut ? null : identity,
});

let lines: string[] = [];

beforeEach(() => {
  vi.stubEnv("APP_ORIGIN", ORIGIN);
  lines = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
    lines.push(String(chunk));
    return true;
  });
  vi.mocked(chooseUsageFor).mockReset().mockResolvedValue(ok(undefined));
  vi.mocked(dismissFirstStepsFor).mockReset().mockResolvedValue(ok(undefined));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("handleChooseUsage (FR1.2, FR5.6)", () => {
  it("keeps the choice of the signed-in person, and never writes it in the log", async () => {
    expect(await handleChooseUsage({ mode: "solo" }, deps())).toMatchObject({ ok: true });
    expect(chooseUsageFor).toHaveBeenCalledWith(
      identity,
      { mode: "solo" },
      { correlationId: CORRELATION },
    );
    expect(lines.join("")).toContain('"route":"first_steps.choose"');
    expect(lines.join("")).not.toContain("solo");
  });

  it("refuses an unknown choice before the database", async () => {
    for (const raw of [{ mode: "couple" }, {}, null]) {
      expect(await handleChooseUsage(raw, deps())).toMatchObject({ ok: false, kind: "validation" });
    }
    expect(chooseUsageFor).not.toHaveBeenCalled();
  });
});

describe("handleCreateFirstOrganizer (FR2.1)", () => {
  it("creates it for the signed-in person, and answers a refused name with its text", async () => {
    vi.mocked(createFirstOrganizerFor)
      .mockResolvedValueOnce(ok({ organizerId: "o-1", name: "Casa" }))
      .mockResolvedValueOnce(validation("name", "organizer.nameRequired"));
    expect(await handleCreateFirstOrganizer({ name: "Casa" }, deps())).toEqual({
      ok: true,
      value: { organizerId: "o-1", name: "Casa" },
    });
    expect(createFirstOrganizerFor).toHaveBeenCalledWith(identity, { name: "Casa" });
    expect(await handleCreateFirstOrganizer({ name: " " }, deps())).toMatchObject({
      kind: "validation",
      message: "Dê um nome ao organizador",
    });
  });
});

describe("handleDismissFirstSteps (FR5.4)", () => {
  it("dismisses the card of the signed-in person", async () => {
    expect(await handleDismissFirstSteps(deps())).toMatchObject({ ok: true });
    expect(dismissFirstStepsFor).toHaveBeenCalledWith(identity, { correlationId: CORRELATION });
    expect(lines.join("")).toContain('"route":"first_steps.dismiss"');
  });

  it("answers an unexpected failure with its code", async () => {
    vi.mocked(dismissFirstStepsFor).mockRejectedValue(new Error("db down"));
    expect(await handleDismissFirstSteps(deps())).toMatchObject({
      ok: false,
      kind: "unexpected",
      correlationId: CORRELATION,
    });
  });
});

it("refuses another origin and a missing session with no effect", async () => {
  const run = [
    (d: ReturnType<typeof deps>) => handleChooseUsage({ mode: "shared" }, d),
    (d: ReturnType<typeof deps>) => handleCreateFirstOrganizer({ name: "Casa" }, d),
    (d: ReturnType<typeof deps>) => handleDismissFirstSteps(d),
  ];
  for (const handler of run) {
    expect(await handler(deps({ origin: "https://evil.example" }))).toMatchObject({
      kind: "forbidden",
    });
    expect(await handler(deps({ signedOut: true }))).toMatchObject({ kind: "unauthenticated" });
  }
  expect(chooseUsageFor).not.toHaveBeenCalled();
  expect(dismissFirstStepsFor).not.toHaveBeenCalled();
});
