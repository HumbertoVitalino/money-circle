import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  archiveBoxFor,
  createBoxFor,
  deleteMovementFor,
  investFor,
  loadBoxMovementsFor,
  loadBoxValueFor,
  loadStartMonthFor,
  redeemFor,
  renameBoxFor,
  restoreBoxFor,
  updateBoxValueFor,
} from "@/app/_server/savings-use-cases";
import { fail, notFound, ok, validation } from "@/shared-kernel/result";
import {
  handleArchiveBox,
  handleCreateBox,
  handleDeleteMovement,
  handleInvest,
  handleLoadMovements,
  handleRedeem,
  handleRenameBox,
  handleRestoreBox,
  handleUpdateBoxValue,
} from "./savings-handlers";

vi.mock("@/app/_server/savings-use-cases", async (importOriginal) => ({
  SAVINGS_ROUTES: (await importOriginal<typeof import("@/app/_server/savings-use-cases")>())
    .SAVINGS_ROUTES,
  archiveBoxFor: vi.fn(),
  createBoxFor: vi.fn(),
  deleteMovementFor: vi.fn(),
  investFor: vi.fn(),
  loadBoxMovementsFor: vi.fn(),
  loadBoxValueFor: vi.fn(),
  loadStartMonthFor: vi.fn(),
  redeemFor: vi.fn(),
  renameBoxFor: vi.fn(),
  restoreBoxFor: vi.fn(),
  updateBoxValueFor: vi.fn(),
}));
vi.mock("@/platform/db/server-call", () => ({ withServerCall: vi.fn(async () => {}) }));

// Intent 261206, U6 (NFR7.27, NFR7.28, BR1.11): the frame of the Savings actions.
const ORIGIN = "http://localhost:3000";
const BOX = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
const MOVEMENT = "3c4d5e6f-7081-4b9c-8d1e-2f3a4b5c6d7e";
const KEY = "4d5e6f70-8192-4cad-9e2f-3a4b5c6d7e8f";
const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const SECRET_NAME = "Reserva da Ana";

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

const BOX_V1 = { boxId: BOX, name: SECRET_NAME, currentValueCents: 123_456, archived: false };
const MOVE = { boxId: BOX, amount: "1.234,56", occurredOn: "2026-12-08", idempotencyKey: KEY };

/** Route, handler, use case, a valid input, the use case's answer and the fields it logs. */
const HANDLERS = [
  [
    "savings.create",
    handleCreateBox,
    createBoxFor,
    { name: SECRET_NAME },
    ok(BOX_V1),
    { boxId: BOX },
  ],
  [
    "savings.rename",
    handleRenameBox,
    renameBoxFor,
    { boxId: BOX, name: SECRET_NAME },
    ok(undefined),
    { boxId: BOX },
  ],
  [
    "savings.update_value",
    handleUpdateBoxValue,
    updateBoxValueFor,
    { boxId: BOX, value: "1.234,56" },
    ok(undefined),
    { boxId: BOX },
  ],
  [
    "savings.archive",
    handleArchiveBox,
    archiveBoxFor,
    { boxId: BOX },
    ok(undefined),
    { boxId: BOX },
  ],
  [
    "savings.restore",
    handleRestoreBox,
    restoreBoxFor,
    { boxId: BOX },
    ok(undefined),
    { boxId: BOX },
  ],
  ["savings.invest", handleInvest, investFor, MOVE, ok(undefined), { boxId: BOX }],
  ["savings.redeem", handleRedeem, redeemFor, MOVE, ok(undefined), { boxId: BOX }],
  [
    "savings.delete_movement",
    handleDeleteMovement,
    deleteMovementFor,
    { boxId: BOX, movementId: MOVEMENT },
    ok(undefined),
    { boxId: BOX, movementId: MOVEMENT },
  ],
  [
    "savings.movements",
    handleLoadMovements,
    loadBoxMovementsFor,
    { boxId: BOX },
    ok({
      items: [
        { movementId: MOVEMENT, kind: "invest", amountCents: 123_456, occurredOn: "2026-12-08" },
      ],
      nextCursor: null,
    }),
    { boxId: BOX },
  ],
] as const;

const USE_CASES = [
  archiveBoxFor,
  createBoxFor,
  deleteMovementFor,
  investFor,
  loadBoxMovementsFor,
  loadBoxValueFor,
  loadStartMonthFor,
  redeemFor,
  renameBoxFor,
  restoreBoxFor,
  updateBoxValueFor,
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

  it(`logs ${route} with the ids only, never a name, a value or a person (NFR7.27)`, async () => {
    mocked().mockResolvedValue(answer as never);
    expect(await call(input, deps())).toMatchObject({ ok: true });
    const line = JSON.parse(lines[0]!) as Record<string, unknown>;
    expect(line).toMatchObject({ route, outcome: "ok", ...fields });
    const text = lines.join("");
    expect(text).not.toContain(SECRET_NAME);
    expect(text).not.toContain(identity.personId);
    expect(text).not.toContain("123456");
    expect(text).not.toContain("1.234,56");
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

describe("Savings handler inputs and refusals", () => {
  it("passes the amount in integer cents and the form's key as they came (BR1.11)", async () => {
    vi.mocked(investFor).mockResolvedValue(ok(undefined));
    await handleInvest(MOVE, deps());
    await handleInvest(MOVE, deps());
    expect(investFor).toHaveBeenCalledTimes(2);
    for (const call of vi.mocked(investFor).mock.calls) {
      expect(call[1]).toEqual({
        boxId: BOX,
        amountCents: 123_456,
        occurredOn: "2026-12-08",
        idempotencyKey: KEY,
      });
    }
    vi.mocked(createBoxFor).mockResolvedValue(ok(BOX_V1));
    await handleCreateBox({ name: "Viagem", initialValue: "3.000,00" }, deps());
    expect(createBoxFor).toHaveBeenCalledWith(expect.anything(), {
      name: "Viagem",
      initialValueCents: 300_000,
    });
  });

  it.each([
    ["a key that is not a uuid", { ...MOVE, idempotencyKey: "abc" }],
    ["a malformed date", { ...MOVE, occurredOn: "08/12/2026" }],
    ["a box id that is not a uuid", { ...MOVE, boxId: "b1" }],
  ])("refuses %s before the use case", async (_label, input) => {
    expect(await handleRedeem(input, deps())).toMatchObject({
      kind: "validation",
      reason: "input",
    });
    expect(redeemFor).not.toHaveBeenCalled();
  });

  it("a redemption above the value names the value of the box, only on the screen (BR1.6, NFR7.29)", async () => {
    vi.mocked(redeemFor).mockResolvedValue(validation("amount", "redeem.aboveValue"));
    vi.mocked(loadBoxValueFor).mockResolvedValue(60_000);
    const answer = await handleRedeem(MOVE, deps());
    expect(answer).toEqual({
      ok: false,
      kind: "validation",
      reason: "redeem.aboveValue",
      message: "A caixinha tem R$ 600,00.",
    });
    expect(JSON.parse(lines[0]!)).toMatchObject({ route: "savings.redeem", outcome: "VALIDATION" });
    expect(lines.join("")).not.toMatch(/600|60000/);
  });

  it("translates NOT_FOUND and CONFLICT into the texts of the rules (BR1.8, BR1.10)", async () => {
    vi.mocked(deleteMovementFor).mockResolvedValue(notFound("movement.not_found"));
    expect(await handleDeleteMovement({ boxId: BOX, movementId: MOVEMENT }, deps())).toMatchObject({
      kind: "not_found",
      message: "Esse movimento já tinha sido apagado.",
    });
    vi.mocked(deleteMovementFor).mockResolvedValue(fail("CONFLICT", "movement.wouldGoNegative"));
    vi.mocked(loadBoxValueFor).mockResolvedValue(10_000);
    expect(await handleDeleteMovement({ boxId: BOX, movementId: MOVEMENT }, deps())).toMatchObject({
      kind: "conflict",
      message: "A caixinha tem R$ 100,00; resgate menos ou atualize o valor antes.",
    });
    vi.mocked(archiveBoxFor).mockResolvedValue(fail("CONFLICT", "box.notEmpty"));
    expect(await handleArchiveBox({ boxId: BOX }, deps())).toMatchObject({
      kind: "conflict",
      message: "Resgate tudo para arquivar.",
    });
    vi.mocked(restoreBoxFor).mockResolvedValue(fail("CONFLICT", "name.taken"));
    expect(await handleRestoreBox({ boxId: BOX }, deps())).toMatchObject({
      message: "Você já tem uma caixinha com esse nome.",
    });
  });

  it("a date out of range names the start of the balance (BR1.9)", async () => {
    vi.mocked(investFor).mockResolvedValue(validation("date", "date.outOfRange"));
    vi.mocked(loadStartMonthFor).mockResolvedValue("2026-09");
    expect(await handleInvest(MOVE, deps())).toMatchObject({
      kind: "validation",
      message: "Use uma data entre 01/09/2026 e hoje.",
    });
    vi.mocked(renameBoxFor).mockResolvedValue(validation("name", "name.invalid"));
    expect(await handleRenameBox({ boxId: BOX, name: "" }, deps())).toMatchObject({
      message: "Use de 1 a 40 caracteres.",
    });
  });

  it("an unexpected failure answers with the correlation id and logs only its type", async () => {
    vi.mocked(updateBoxValueFor).mockRejectedValue(new Error(`value ${SECRET_NAME} 123456`));
    expect(await handleUpdateBoxValue({ boxId: BOX, value: "1,00" }, deps())).toMatchObject({
      ok: false,
      kind: "unexpected",
      correlationId: CORRELATION,
    });
    expect(JSON.parse(lines[0]!)).toMatchObject({
      route: "savings.update_value",
      outcome: "unexpected",
    });
    expect(lines.join("")).not.toContain(SECRET_NAME);
  });
});
