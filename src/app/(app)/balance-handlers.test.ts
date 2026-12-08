import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deferWelcomeFor, setStartingWealthFor } from "@/app/_server/personal-balance-use-cases";
import { fail, notFound, ok } from "@/shared-kernel/result";
import { handleDeferWelcome, handleSetStartingWealth } from "./balance-handlers";

// Intent 261206, U4 (F2, F3; BR1.1, BR2.3, BR8.3; NFR7.18, NFR7.20): the starting wealth and the
// welcome, server side. Each one refuses another origin and a missing session with no effect,
// validates the value before the domain and writes one line with its code and outcome
// (starting_wealth.set with `created`), never the value.
vi.mock("@/app/_server/personal-balance-use-cases", () => ({
  BALANCE_ROUTES: { setStartingWealth: "starting_wealth.set", deferWelcome: "welcome.defer" },
  deferWelcomeFor: vi.fn(),
  setStartingWealthFor: vi.fn(),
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
const deps = (overrides: { origin?: string | null; signedOut?: boolean } = {}) => ({
  meta: {
    origin: overrides.origin === undefined ? ORIGIN : overrides.origin,
    address: "address",
    correlationId: CORRELATION,
  },
  identity: overrides.signedOut ? null : identity,
});

let lines: string[] = [];

function logged(): Record<string, unknown>[] {
  return lines
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line) as Record<string, unknown>);
}

beforeEach(() => {
  vi.stubEnv("APP_ORIGIN", ORIGIN);
  lines = [];
  vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
    lines.push(String(chunk));
    return true;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.mocked(setStartingWealthFor).mockReset();
  vi.mocked(deferWelcomeFor).mockReset();
});

describe("setStartingWealth (F3; BR1.1, BR1.2)", () => {
  it("refuses another origin and a missing session with no effect (NFR14.5)", async () => {
    for (const origin of ["https://evil.example", null]) {
      expect(await handleSetStartingWealth({ amountCents: 1 }, deps({ origin }))).toMatchObject({
        ok: false,
        kind: "forbidden",
      });
    }
    expect(
      await handleSetStartingWealth({ amountCents: 1 }, deps({ signedOut: true })),
    ).toMatchObject({ ok: false, kind: "unauthenticated" });
    expect(setStartingWealthFor).not.toHaveBeenCalled();
  });

  it("refuses a negative, too large, fractional or missing value before the domain", async () => {
    const cases: [unknown, string][] = [
      [{ amountCents: -1 }, "O patrimônio não pode ser negativo"],
      [{ amountCents: 1_000_000_000_000 }, "Digite um valor até R$ 99.999.999,99"],
      [{ amountCents: 1.5 }, "Digite um valor em reais"],
      [{}, "Digite um valor em reais"],
      [null, "Digite um valor em reais"],
    ];
    for (const [input, message] of cases) {
      expect(await handleSetStartingWealth(input, deps())).toMatchObject({
        ok: false,
        kind: "validation",
        message,
      });
    }
    expect(setStartingWealthFor).not.toHaveBeenCalled();
    expect(logged().map((l) => l.outcome)).toEqual(Array(5).fill("VALIDATION"));
  });

  it("saves zero and the maximum, and logs `created` without the value (NFR7.18, BR8.3)", async () => {
    vi.mocked(setStartingWealthFor).mockResolvedValueOnce(
      ok({ amountCents: 0, startMonth: "2026-11", created: true }),
    );
    vi.mocked(setStartingWealthFor).mockResolvedValueOnce(
      ok({ amountCents: 9_999_999_999, startMonth: "2026-11", created: false }),
    );
    expect(await handleSetStartingWealth({ amountCents: 0 }, deps())).toEqual({
      ok: true,
      value: { amountCents: 0, startMonth: "2026-11", created: true },
    });
    expect(await handleSetStartingWealth({ amountCents: 9_999_999_999 }, deps())).toMatchObject({
      ok: true,
    });
    expect(setStartingWealthFor).toHaveBeenCalledWith(
      identity,
      { amountCents: 0 },
      { correlationId: CORRELATION },
    );
    const [first, second] = logged();
    expect(first).toMatchObject({ route: "starting_wealth.set", outcome: "ok", created: true });
    expect(second).toMatchObject({ outcome: "ok", created: false });
    expect(lines.join("")).not.toContain("9999999999");
  });

  it("answers a domain refusal with its own text, and an exception as unexpected (NFR7.20)", async () => {
    vi.mocked(setStartingWealthFor).mockResolvedValueOnce(
      fail("VALIDATION", "startingWealth.tooLarge"),
    );
    expect(await handleSetStartingWealth({ amountCents: 5 }, deps())).toMatchObject({
      ok: false,
      kind: "validation",
      message: "Digite um valor até R$ 99.999.999,99",
    });
    vi.mocked(setStartingWealthFor).mockRejectedValueOnce(new Error("connection lost"));
    expect(await handleSetStartingWealth({ amountCents: 5 }, deps())).toMatchObject({
      ok: false,
      kind: "unexpected",
      correlationId: CORRELATION,
    });
    expect(logged().map((l) => l.outcome)).toEqual(["VALIDATION", "unexpected"]);
    expect(logged()[1]).not.toHaveProperty("created");
  });
});

describe("deferWelcome (F2; BR2.3)", () => {
  it("refuses another origin and a missing session with no effect", async () => {
    expect(await handleDeferWelcome(deps({ origin: "https://evil.example" }))).toMatchObject({
      ok: false,
      kind: "forbidden",
    });
    expect(await handleDeferWelcome(deps({ signedOut: true }))).toMatchObject({
      ok: false,
      kind: "unauthenticated",
    });
    expect(deferWelcomeFor).not.toHaveBeenCalled();
  });

  it("writes the mark and logs welcome.defer", async () => {
    vi.mocked(deferWelcomeFor).mockResolvedValue(ok(undefined));
    expect(await handleDeferWelcome(deps())).toEqual({ ok: true, value: undefined });
    expect(deferWelcomeFor).toHaveBeenCalledWith(identity, { correlationId: CORRELATION });
    expect(logged()).toEqual([expect.objectContaining({ route: "welcome.defer", outcome: "ok" })]);
  });

  it("answers NOT_FOUND and an exception, so the welcome offers Tentar de novo", async () => {
    vi.mocked(deferWelcomeFor).mockResolvedValueOnce(notFound());
    expect(await handleDeferWelcome(deps())).toMatchObject({ ok: false, kind: "not_found" });
    vi.mocked(deferWelcomeFor).mockRejectedValueOnce(new Error("connection lost"));
    expect(await handleDeferWelcome(deps())).toMatchObject({ ok: false, kind: "unexpected" });
    expect(logged().map((l) => l.outcome)).toEqual(["NOT_FOUND", "unexpected"]);
  });
});
