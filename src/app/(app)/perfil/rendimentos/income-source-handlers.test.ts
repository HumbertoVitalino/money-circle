import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  addOneOffFor,
  changeSourceFor,
  clearAdjustmentFor,
  createSourceFor,
  deleteSourceFor,
  endSourceFor,
  removeOneOffFor,
  saveMonthIncomeFor,
} from "@/app/_server/personal-income-use-cases";
import { fail, ok } from "@/shared-kernel/result";
import {
  handleAddOneOff,
  handleChangeIncomeSource,
  handleClearAdjustment,
  handleCreateIncomeSource,
  handleDeleteIncomeSource,
  handleEndIncomeSource,
  handleRemoveOneOff,
  handleSaveMonthIncome,
} from "./income-source-handlers";

// Intent 261206, U1 (F1–F4, BR5.3, AC7.1.4): the boundary of Perfil > Rendimentos. U2 (F2–F5,
// BR4.2, NFR7.9): the save of R4, "Voltar ao padrão" and the one-off incomes.
vi.mock("@/app/_server/personal-income-use-cases", () => ({
  addOneOffFor: vi.fn(),
  changeSourceFor: vi.fn(),
  clearAdjustmentFor: vi.fn(),
  createSourceFor: vi.fn(),
  deleteSourceFor: vi.fn(),
  endSourceFor: vi.fn(),
  removeOneOffFor: vi.fn(),
  saveMonthIncomeFor: vi.fn(),
}));
vi.mock("@/platform/db/server-call", () => ({ withServerCall: vi.fn(async () => {}) }));

const ORIGIN = "http://localhost:3000";
const SOURCE = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const SECRET_NAME = "Salário da Ana";
const SECRET_CENTS = 412_345;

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

const source = {
  sourceId: SOURCE,
  name: SECRET_NAME,
  startMonth: "2026-12",
  endMonth: null,
  currentDefaultCents: SECRET_CENTS,
};

const HANDLERS = [
  [
    "income_source.create",
    handleCreateIncomeSource,
    createSourceFor,
    { name: SECRET_NAME, defaultCents: SECRET_CENTS, startMonth: "2026-12" },
    ok(source),
  ],
  [
    "income_source.change",
    handleChangeIncomeSource,
    changeSourceFor,
    { sourceId: SOURCE, defaultCents: SECRET_CENTS },
    ok(source),
  ],
  [
    "income_source.end",
    handleEndIncomeSource,
    endSourceFor,
    { sourceId: SOURCE, fromMonth: "2027-03" },
    ok(undefined),
  ],
  [
    "income_source.delete",
    handleDeleteIncomeSource,
    deleteSourceFor,
    { sourceId: SOURCE },
    ok(undefined),
  ],
] as const;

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
  vi.mocked(createSourceFor).mockReset();
  vi.mocked(changeSourceFor).mockReset();
  vi.mocked(endSourceFor).mockReset();
  vi.mocked(deleteSourceFor).mockReset();
  vi.mocked(saveMonthIncomeFor).mockReset();
  vi.mocked(clearAdjustmentFor).mockReset();
  vi.mocked(addOneOffFor).mockReset();
  vi.mocked(removeOneOffFor).mockReset();
});

describe.each(HANDLERS)("%s", (route, handler, useCase, input, answer) => {
  it("refuses another origin and a missing session with no effect (NFR14.3)", async () => {
    for (const origin of ["https://evil.example", null]) {
      expect(await handler(input, deps({ origin }))).toMatchObject({
        ok: false,
        kind: "forbidden",
      });
    }
    expect(await handler(input, deps({ signedOut: true }))).toMatchObject({
      ok: false,
      kind: "unauthenticated",
    });
    expect(useCase).not.toHaveBeenCalled();
  });

  it("refuses an invalid input before the domain", async () => {
    // Create has no sourceId: its broken field is the fractional amount.
    for (const invalid of [null, {}, { ...input, sourceId: "x", defaultCents: 1.5 }]) {
      expect(await handler(invalid, deps())).toEqual({
        ok: false,
        kind: "validation",
        reason: "input",
        message: "Confira os dados e tente de novo.",
      });
    }
    expect(useCase).not.toHaveBeenCalled();
  });

  it(`logs ${route} with its outcome and never the name, the amount nor an id (AC7.1.4)`, async () => {
    // The union of the four use cases is not callable as one mock type; each answer fits its own.
    (vi.mocked(useCase) as unknown as { mockResolvedValue(v: unknown): void }).mockResolvedValue(
      answer,
    );
    expect(await handler(input, deps())).toMatchObject({ ok: true });
    expect(useCase).toHaveBeenCalledWith(identity, input);
    const entry = JSON.parse(lines[0]!) as Record<string, unknown>;
    expect(entry).toMatchObject({ route, outcome: "ok", correlationId: CORRELATION });
    const logged = lines.join("");
    expect(logged).not.toContain(SECRET_NAME);
    expect(logged).not.toContain(String(SECRET_CENTS));
    expect(logged).not.toContain(SOURCE);
    expect(logged).not.toContain(identity.personId);
  });
});

describe("income source handler results", () => {
  const create = { name: "Salário", defaultCents: 500_000, startMonth: "2026-12" };

  it("refuses an amount that is not integer cents at the boundary (never a float)", async () => {
    for (const defaultCents of [5000.5, "5000", Number.NaN]) {
      expect(await handleCreateIncomeSource({ ...create, defaultCents }, deps())).toMatchObject({
        ok: false,
        kind: "validation",
        reason: "input",
      });
    }
    expect(createSourceFor).not.toHaveBeenCalled();
  });

  it.each([
    ["VALIDATION", "incomeSource.name", "validation", "Informe um nome de até 60 caracteres"],
    [
      "VALIDATION",
      "incomeSource.amount",
      "validation",
      "Informe um valor entre R$ 0,01 e R$ 9.999.999,99",
    ],
    [
      "VALIDATION",
      "incomeSource.startMonth",
      "validation",
      "Escolha um mês entre janeiro de 2000 e o mês atual",
    ],
    [
      "VALIDATION",
      "incomeSource.limit",
      "validation",
      "Você chegou ao limite de 20 fontes. Encerre ou exclua uma antes.",
    ],
    ["NOT_FOUND", "incomeSource.not_found", "not_found", "Esta fonte não existe mais."],
  ] as const)("maps %s %s to its message", async (code, reason, kind, message) => {
    vi.mocked(createSourceFor).mockResolvedValue(fail(code, reason));
    expect(await handleCreateIncomeSource(create, deps())).toEqual({
      ok: false,
      kind,
      reason,
      message,
    });
    expect(JSON.parse(lines[0]!)).toMatchObject({ route: "income_source.create", outcome: code });
  });

  it("maps the end and the change of an ended source to their messages", async () => {
    vi.mocked(endSourceFor).mockResolvedValue(fail("VALIDATION", "incomeSource.endMonth"));
    expect(
      await handleEndIncomeSource({ sourceId: SOURCE, fromMonth: "2026-01" }, deps()),
    ).toMatchObject({ kind: "validation", message: "Escolha um mês depois do início da fonte" });
    vi.mocked(changeSourceFor).mockResolvedValue(fail("VALIDATION", "incomeSource.ended"));
    expect(
      await handleChangeIncomeSource({ sourceId: SOURCE, defaultCents: 100 }, deps()),
    ).toMatchObject({
      kind: "validation",
      message: "Esta fonte já foi encerrada. Para um valor novo, adicione outra fonte.",
    });
  });

  it("answers an unexpected failure with the correlation id only, without the name", async () => {
    vi.mocked(createSourceFor).mockRejectedValue(new TypeError(`insert of ${SECRET_NAME}`));
    expect(await handleCreateIncomeSource({ ...create, name: SECRET_NAME }, deps())).toEqual({
      ok: false,
      kind: "unexpected",
      message: "Algo deu errado. Tente de novo.",
      correlationId: CORRELATION,
    });
    expect(lines.join("")).not.toContain(SECRET_NAME);
  });
});

const ONE_OFF = "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f";
const SECRET_DESCRIPTION = "Venda da bicicleta";
const KEY = "0b1c2d3e-4f5a-4b6c-8d7e-9f0a1b2c3d4e";
// Not the month of the log timestamp, so the line can be searched for it.
const SECRET_MONTH = "2025-03";

const U2_HANDLERS = [
  [
    "income_source.adjust",
    handleSaveMonthIncome,
    saveMonthIncomeFor,
    {
      month: SECRET_MONTH,
      lines: [
        { sourceId: SOURCE, amountCents: SECRET_CENTS },
        { sourceId: ONE_OFF, amountCents: null },
      ],
    },
    ok(undefined),
  ],
  [
    "income_source.clear_adjustment",
    handleClearAdjustment,
    clearAdjustmentFor,
    { sourceId: SOURCE, month: SECRET_MONTH },
    ok(undefined),
  ],
  [
    "income_one_off.add",
    handleAddOneOff,
    addOneOffFor,
    {
      receivedOn: "2025-03-05",
      amountCents: SECRET_CENTS,
      description: SECRET_DESCRIPTION,
      idempotencyKey: KEY,
    },
    ok({
      oneOffId: ONE_OFF,
      receivedOn: "2025-03-05",
      amountCents: SECRET_CENTS,
      description: SECRET_DESCRIPTION,
    }),
  ],
  [
    "income_one_off.remove",
    handleRemoveOneOff,
    removeOneOffFor,
    { oneOffId: ONE_OFF },
    ok(undefined),
  ],
] as const;

describe.each(U2_HANDLERS)("%s (U2)", (route, handler, useCase, input, answer) => {
  it("refuses another origin and a missing session with no effect (NFR14.3)", async () => {
    for (const origin of ["https://evil.example", null]) {
      expect(await handler(input, deps({ origin }))).toMatchObject({
        ok: false,
        kind: "forbidden",
      });
    }
    expect(await handler(input, deps({ signedOut: true }))).toMatchObject({
      ok: false,
      kind: "unauthenticated",
    });
    expect(useCase).not.toHaveBeenCalled();
  });

  it("refuses an invalid input before the domain", async () => {
    // Each handler has one broken field here: the month, the id or the fractional amount.
    const broken = { ...input, month: 202503, oneOffId: "x", amountCents: 1.5 };
    for (const invalid of [null, {}, "x", broken]) {
      expect(await handler(invalid, deps())).toMatchObject({
        ok: false,
        kind: "validation",
        reason: "input",
        message: "Confira os dados e tente de novo.",
      });
    }
    expect(useCase).not.toHaveBeenCalled();
  });

  it(`logs ${route} with its outcome, never a value, a description nor an id (BR4.2, NFR7.9)`, async () => {
    (vi.mocked(useCase) as unknown as { mockResolvedValue(v: unknown): void }).mockResolvedValue(
      answer,
    );
    expect(await handler(input, deps())).toMatchObject({ ok: true });
    expect(useCase).toHaveBeenCalledWith(identity, input);
    const entry = JSON.parse(lines[0]!) as Record<string, unknown>;
    expect(entry).toMatchObject({ route, outcome: "ok", correlationId: CORRELATION });
    const logged = lines.join("");
    for (const secret of [
      SECRET_DESCRIPTION,
      String(SECRET_CENTS),
      SOURCE,
      ONE_OFF,
      KEY,
      SECRET_MONTH,
      identity.personId,
    ]) {
      expect(logged).not.toContain(secret);
    }
    // Only the fields of every log line: no field carries the input (BR4.2).
    expect(Object.keys(entry).sort()).toEqual(
      ["correlationId", "durationMs", "level", "outcome", "route", "ts"].sort(),
    );
  });
});

describe("U2 handler results", () => {
  const save = { month: SECRET_MONTH, lines: [{ sourceId: SOURCE, amountCents: 100 }] };

  it("refuses a line amount that is not integer cents, and more than 100 lines", async () => {
    for (const amountCents of [10.5, "100", Number.NaN]) {
      expect(
        await handleSaveMonthIncome(
          { month: SECRET_MONTH, lines: [{ sourceId: SOURCE, amountCents }] },
          deps(),
        ),
      ).toMatchObject({ ok: false, kind: "validation", reason: "input" });
    }
    const many = Array.from({ length: 101 }, () => ({ sourceId: SOURCE, amountCents: 1 }));
    expect(await handleSaveMonthIncome({ month: SECRET_MONTH, lines: many }, deps())).toMatchObject(
      {
        ok: false,
        reason: "input",
      },
    );
    expect(saveMonthIncomeFor).not.toHaveBeenCalled();
  });

  it("answers VALIDATION with the line it refers to and its message (BR1.8)", async () => {
    vi.mocked(saveMonthIncomeFor).mockResolvedValue(
      fail("VALIDATION", "adjustment.amount", [{ field: "lines.3", reason: "adjustment.amount" }]),
    );
    expect(await handleSaveMonthIncome(save, deps())).toEqual({
      ok: false,
      kind: "validation",
      reason: "adjustment.amount",
      message: "Informe um valor entre R$ 0,00 e R$ 9.999.999,99",
      line: 3,
    });
    expect(JSON.parse(lines[0]!)).toMatchObject({
      route: "income_source.adjust",
      outcome: "VALIDATION",
    });
  });

  it("answers NOT_FOUND of a line with its index, and a failure without a line without one", async () => {
    vi.mocked(saveMonthIncomeFor).mockResolvedValue(
      fail("NOT_FOUND", "incomeSource.not_found", [
        { field: "lines.0", reason: "incomeSource.not_found" },
      ]),
    );
    expect(await handleSaveMonthIncome(save, deps())).toEqual({
      ok: false,
      kind: "not_found",
      reason: "incomeSource.not_found",
      message: "Esta fonte não existe mais.",
      line: 0,
    });
    vi.mocked(saveMonthIncomeFor).mockResolvedValue(
      fail("VALIDATION", "adjustment.month", [{ field: "month", reason: "adjustment.month" }]),
    );
    const month = await handleSaveMonthIncome(save, deps());
    expect(month).toEqual({
      ok: false,
      kind: "validation",
      reason: "adjustment.month",
      message: "Escolha um mês em que a fonte vale, até o mês atual",
    });
  });

  it.each([
    ["oneOff.date", "validation", "Escolha uma data entre 01/01/2000 e hoje"],
    ["oneOff.amount", "validation", "Informe um valor entre R$ 0,01 e R$ 9.999.999,99"],
    ["oneOff.description", "validation", "Informe uma descrição de até 140 caracteres"],
  ] as const)(
    "maps the one-off income failure %s to its message",
    async (reason, kind, message) => {
      vi.mocked(addOneOffFor).mockResolvedValue(fail("VALIDATION", reason));
      expect(
        await handleAddOneOff(
          { receivedOn: "2025-03-05", amountCents: 1, description: "x", idempotencyKey: KEY },
          deps(),
        ),
      ).toEqual({ ok: false, kind, reason, message });
    },
  );

  it("maps another person's one-off income to NOT_FOUND", async () => {
    vi.mocked(removeOneOffFor).mockResolvedValue(fail("NOT_FOUND", "oneOff.not_found"));
    expect(await handleRemoveOneOff({ oneOffId: ONE_OFF }, deps())).toEqual({
      ok: false,
      kind: "not_found",
      reason: "oneOff.not_found",
      message: "Esta entrada não existe mais.",
    });
    expect(JSON.parse(lines[0]!)).toMatchObject({
      route: "income_one_off.remove",
      outcome: "NOT_FOUND",
    });
  });

  it("answers an unexpected failure with the correlation id only, without the description", async () => {
    vi.mocked(addOneOffFor).mockRejectedValue(new TypeError(`insert of ${SECRET_DESCRIPTION}`));
    expect(
      await handleAddOneOff(
        {
          receivedOn: "2025-03-05",
          amountCents: 1,
          description: SECRET_DESCRIPTION,
          idempotencyKey: KEY,
        },
        deps(),
      ),
    ).toEqual({
      ok: false,
      kind: "unexpected",
      message: "Algo deu errado. Tente de novo.",
      correlationId: CORRELATION,
    });
    expect(lines.join("")).not.toContain(SECRET_DESCRIPTION);
    vi.mocked(saveMonthIncomeFor).mockRejectedValue(new Error("boom"));
    expect(await handleSaveMonthIncome(save, deps())).toMatchObject({
      ok: false,
      kind: "unexpected",
      correlationId: CORRELATION,
    });
  });
});
