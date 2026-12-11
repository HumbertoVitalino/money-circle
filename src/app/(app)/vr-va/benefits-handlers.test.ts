import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  archiveBenefitFor,
  createBenefitFor,
  deleteRechargeFor,
  loadBenefitsFor,
  loadRechargesFor,
  rechargeFor,
  renameBenefitFor,
  restoreBenefitFor,
  usageFor,
} from "@/app/_server/benefits-use-cases";
import { fail, notFound, ok, validation } from "@/shared-kernel/result";
import {
  handleArchiveBenefit,
  handleCreateBenefit,
  handleDeleteRecharge,
  handleLoadRecharges,
  handleLoadUsage,
  handleRecharge,
  handleRenameBenefit,
  handleRestoreBenefit,
} from "./benefits-handlers";

vi.mock("@/app/_server/benefits-use-cases", async (importOriginal) => ({
  BENEFITS_ROUTES: (await importOriginal<typeof import("@/app/_server/benefits-use-cases")>())
    .BENEFITS_ROUTES,
  archiveBenefitFor: vi.fn(),
  createBenefitFor: vi.fn(),
  deleteRechargeFor: vi.fn(),
  loadBenefitsFor: vi.fn(),
  loadRechargesFor: vi.fn(),
  rechargeFor: vi.fn(),
  renameBenefitFor: vi.fn(),
  restoreBenefitFor: vi.fn(),
  usageFor: vi.fn(),
}));
vi.mock("@/platform/db/server-call", () => ({ withServerCall: vi.fn(async () => {}) }));

// Intent 261206, U7 (NFR7.30, NFR7.31, NFR9.4; F1 to F7): the frame of the Benefits actions.
const ORIGIN = "http://localhost:3000";
const BENEFIT = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
const RECHARGE = "3c4d5e6f-7081-4b9c-8d1e-2f3a4b5c6d7e";
const KEY = "4d5e6f70-8192-4cad-9e2f-3a4b5c6d7e8f";
const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const SECRET_NAME = "Ticket da Ana";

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

const BENEFIT_V1 = {
  benefitId: BENEFIT,
  kind: "vr" as const,
  name: SECRET_NAME,
  archived: false,
  balanceCents: 123_456,
};
const RECHARGE_INPUT = {
  benefitId: BENEFIT,
  amount: "1.234,56",
  rechargedOn: "2026-12-08",
  idempotencyKey: KEY,
};

/** Route, handler, use case, a valid input, the use case's answer and the fields it logs. */
const HANDLERS = [
  [
    "benefits.create",
    handleCreateBenefit,
    createBenefitFor,
    { kind: "vr", name: SECRET_NAME },
    ok(BENEFIT_V1),
    { benefitId: BENEFIT },
  ],
  [
    "benefits.rename",
    handleRenameBenefit,
    renameBenefitFor,
    { benefitId: BENEFIT, name: SECRET_NAME },
    ok(undefined),
    { benefitId: BENEFIT },
  ],
  [
    "benefits.archive",
    handleArchiveBenefit,
    archiveBenefitFor,
    { benefitId: BENEFIT },
    ok(undefined),
    { benefitId: BENEFIT },
  ],
  [
    "benefits.restore",
    handleRestoreBenefit,
    restoreBenefitFor,
    { benefitId: BENEFIT },
    ok(undefined),
    { benefitId: BENEFIT },
  ],
  [
    "benefits.recharge",
    handleRecharge,
    rechargeFor,
    RECHARGE_INPUT,
    ok({ rechargeId: RECHARGE }),
    { benefitId: BENEFIT, rechargeId: RECHARGE },
  ],
  [
    "benefits.delete_recharge",
    handleDeleteRecharge,
    deleteRechargeFor,
    { benefitId: BENEFIT, rechargeId: RECHARGE },
    ok(undefined),
    { benefitId: BENEFIT, rechargeId: RECHARGE },
  ],
  [
    "benefits.recharges",
    handleLoadRecharges,
    loadRechargesFor,
    { benefitId: BENEFIT },
    ok({
      items: [{ rechargeId: RECHARGE, amountCents: 123_456, rechargedOn: "2026-12-08" }],
      nextCursor: null,
    }),
    { benefitId: BENEFIT },
  ],
  [
    "benefits.usage",
    handleLoadUsage,
    usageFor,
    { benefitId: BENEFIT, month: "2026-12" },
    ok({
      benefitId: BENEFIT,
      month: "2026-12",
      lines: [
        {
          key: "o:c",
          organizerName: "Casa",
          categoryName: "Mercado",
          totalCents: 123_456,
          count: 3,
        },
      ],
      totalCents: 123_456,
      count: 3,
    }),
    { benefitId: BENEFIT },
  ],
] as const;

const USE_CASES = [
  archiveBenefitFor,
  createBenefitFor,
  deleteRechargeFor,
  loadBenefitsFor,
  loadRechargesFor,
  rechargeFor,
  renameBenefitFor,
  restoreBenefitFor,
  usageFor,
];

let lines: string[] = [];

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
  for (const fn of USE_CASES) vi.mocked(fn).mockReset();
});

type Deps = ReturnType<typeof deps>;
type AnyHandler = (raw: unknown, context: Deps) => Promise<unknown>;
type AnyUseCase = (...args: never[]) => unknown;

describe.each(HANDLERS)("%s", (route, handler, useCase, input, answer, fields) => {
  const call = handler as unknown as AnyHandler;
  const mocked = () => vi.mocked(useCase as unknown as AnyUseCase);

  it("refuses another origin and a missing session with no effect", async () => {
    expect(await call(input, deps({ origin: "https://evil.example" }))).toMatchObject({
      kind: "forbidden",
    });
    expect(await call(input, deps({ signedOut: true }))).toMatchObject({
      kind: "unauthenticated",
    });
    expect(useCase).not.toHaveBeenCalled();
  });

  it(`logs ${route} with the ids only, never a name, a value or a person (NFR7.30)`, async () => {
    mocked().mockResolvedValue(answer as never);
    expect(await call(input, deps())).toMatchObject({ ok: true });
    const line = JSON.parse(lines[0]!) as Record<string, unknown>;
    expect(line).toMatchObject({ route, outcome: "ok", ...fields });
    const text = lines.join("");
    expect(text).not.toContain(SECRET_NAME);
    expect(text).not.toContain(identity.personId);
    expect(text).not.toContain("123456");
    expect(text).not.toContain("1.234,56");
    expect(text).not.toContain("Mercado");
  });

  it("refuses an input that is not an object with no effect", async () => {
    expect(await call("nada", deps())).toMatchObject({
      ok: false,
      kind: "validation",
      reason: "input",
      message: "Confira os dados e tente de novo.",
    });
    expect(useCase).not.toHaveBeenCalled();
  });
});

describe("Benefits handler inputs and refusals", () => {
  it("passes the amount in integer cents and the form's key as they came (F2)", async () => {
    vi.mocked(rechargeFor).mockResolvedValue(ok({ rechargeId: RECHARGE }));
    await handleRecharge(RECHARGE_INPUT, deps());
    await handleRecharge(RECHARGE_INPUT, deps());
    expect(rechargeFor).toHaveBeenCalledTimes(2);
    for (const call of vi.mocked(rechargeFor).mock.calls) {
      expect(call[1]).toEqual({
        benefitId: BENEFIT,
        amountCents: 123_456,
        rechargedOn: "2026-12-08",
        idempotencyKey: KEY,
      });
    }
  });

  it.each([
    ["a key that is not a uuid", { ...RECHARGE_INPUT, idempotencyKey: "abc" }],
    ["a malformed date", { ...RECHARGE_INPUT, rechargedOn: "08/12/2026" }],
    ["a benefit id that is not a uuid", { ...RECHARGE_INPUT, benefitId: "b1" }],
  ])("refuses %s before the use case", async (_label, input) => {
    expect(await handleRecharge(input, deps())).toMatchObject({
      kind: "validation",
      reason: "input",
    });
    expect(rechargeFor).not.toHaveBeenCalled();
  });

  it("refuses a kind other than VR or VA and a month that is not YYYY-MM", async () => {
    expect(await handleCreateBenefit({ kind: "vt", name: "VT" }, deps())).toMatchObject({
      reason: "input",
    });
    expect(await handleLoadUsage({ benefitId: BENEFIT, month: "2026-13" }, deps())).toMatchObject({
      reason: "input",
    });
    expect(createBenefitFor).not.toHaveBeenCalled();
    expect(usageFor).not.toHaveBeenCalled();
  });

  it("names the kind of a taken benefit, on creation and on restoration (BR1.1, BR1.6)", async () => {
    vi.mocked(createBenefitFor).mockResolvedValue(fail("CONFLICT", "benefit.kindTaken"));
    expect(await handleCreateBenefit({ kind: "va", name: "VA" }, deps())).toEqual({
      ok: false,
      kind: "conflict",
      reason: "benefit.kindTaken",
      message: "Você já tem um VA.",
    });
    vi.mocked(restoreBenefitFor).mockResolvedValue(fail("CONFLICT", "benefit.kindTaken"));
    vi.mocked(loadBenefitsFor).mockResolvedValue(ok([{ ...BENEFIT_V1, archived: true }]));
    expect(await handleRestoreBenefit({ benefitId: BENEFIT }, deps())).toMatchObject({
      kind: "conflict",
      message: "Você já tem um VR.",
    });
    expect(JSON.parse(lines[0]!)).toMatchObject({ route: "benefits.create", outcome: "CONFLICT" });
  });

  it("translates NOT_FOUND, CONFLICT and VALIDATION into the texts of the rules (BR1.3, BR1.5)", async () => {
    vi.mocked(deleteRechargeFor).mockResolvedValue(notFound("recharge.not_found"));
    expect(
      await handleDeleteRecharge({ benefitId: BENEFIT, rechargeId: RECHARGE }, deps()),
    ).toMatchObject({ kind: "not_found", message: "Recarga não encontrada." });
    vi.mocked(rechargeFor).mockResolvedValue(fail("CONFLICT", "benefit.archived"));
    expect(await handleRecharge(RECHARGE_INPUT, deps())).toMatchObject({
      kind: "conflict",
      message: "Este benefício está arquivado.",
    });
    vi.mocked(rechargeFor).mockResolvedValue(validation("rechargedOn", "date.future"));
    expect(await handleRecharge(RECHARGE_INPUT, deps())).toMatchObject({
      kind: "validation",
      message: "A data não pode ser no futuro.",
    });
    vi.mocked(renameBenefitFor).mockResolvedValue(validation("name", "name.invalid"));
    expect(await handleRenameBenefit({ benefitId: BENEFIT, name: "" }, deps())).toMatchObject({
      message: "Informe um nome de até 40 caracteres.",
    });
  });

  it("an unexpected failure answers with the correlation id and logs only its type", async () => {
    vi.mocked(archiveBenefitFor).mockRejectedValue(new Error(`benefit ${SECRET_NAME} 123456`));
    expect(await handleArchiveBenefit({ benefitId: BENEFIT }, deps())).toMatchObject({
      ok: false,
      kind: "unexpected",
      correlationId: CORRELATION,
    });
    expect(JSON.parse(lines[0]!)).toMatchObject({
      route: "benefits.archive",
      outcome: "unexpected",
    });
    expect(lines.join("")).not.toContain(SECRET_NAME);
  });
});
