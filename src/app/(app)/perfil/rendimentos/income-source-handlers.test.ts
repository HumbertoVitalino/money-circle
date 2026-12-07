import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  changeSourceFor,
  createSourceFor,
  deleteSourceFor,
  endSourceFor,
} from "@/app/_server/personal-income-use-cases";
import { fail, ok } from "@/shared-kernel/result";
import {
  handleChangeIncomeSource,
  handleCreateIncomeSource,
  handleDeleteIncomeSource,
  handleEndIncomeSource,
} from "./income-source-handlers";

// Intent 261206, U1 (F1–F4, BR5.3, AC7.1.4): the boundary of Perfil > Rendimentos.
vi.mock("@/app/_server/personal-income-use-cases", () => ({
  changeSourceFor: vi.fn(),
  createSourceFor: vi.fn(),
  deleteSourceFor: vi.fn(),
  endSourceFor: vi.fn(),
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
