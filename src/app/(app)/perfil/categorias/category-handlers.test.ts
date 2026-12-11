import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  archiveCategoryFor,
  createCategoryFor,
  renameCategoryFor,
  restoreCategoryFor,
} from "@/app/_server/category-use-cases";
import { fail, ok } from "@/shared-kernel/result";
import {
  handleArchiveCategory,
  handleCreateCategory,
  handleRenameCategory,
  handleRestoreCategory,
} from "./category-handlers";

vi.mock("@/app/_server/category-use-cases", () => ({
  archiveCategoryFor: vi.fn(),
  createCategoryFor: vi.fn(),
  renameCategoryFor: vi.fn(),
  restoreCategoryFor: vi.fn(),
}));
vi.mock("@/platform/db/server-call", () => ({ withServerCall: vi.fn(async () => {}) }));

const ORIGIN = "http://localhost:3000";
const ORGANIZER = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const CATEGORY = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const SECRET_NAME = "Terapia da Ana";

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

const target = { organizerId: ORGANIZER, categoryId: CATEGORY };
const HANDLERS = [
  [
    "category.create",
    handleCreateCategory,
    createCategoryFor,
    { organizerId: ORGANIZER, kind: "expense", name: SECRET_NAME },
  ],
  ["category.rename", handleRenameCategory, renameCategoryFor, { ...target, name: SECRET_NAME }],
  ["category.archive", handleArchiveCategory, archiveCategoryFor, target],
  ["category.restore", handleRestoreCategory, restoreCategoryFor, target],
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
  vi.mocked(createCategoryFor).mockReset();
  vi.mocked(renameCategoryFor).mockReset();
  vi.mocked(archiveCategoryFor).mockReset();
  vi.mocked(restoreCategoryFor).mockReset();
});

describe.each(HANDLERS)("%s", (route, handler, useCase, input) => {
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
    for (const invalid of [null, {}, { ...input, organizerId: "x" }]) {
      expect(await handler(invalid, deps())).toEqual({
        ok: false,
        kind: "validation",
        reason: "input",
        message: "Confira os dados e tente de novo.",
      });
    }
    expect(useCase).not.toHaveBeenCalled();
  });

  it(`logs ${route} with its outcome and never the name (NFR7.6, NFR13.7)`, async () => {
    vi.mocked(useCase).mockResolvedValue(
      ok({
        categoryId: CATEGORY,
        name: SECRET_NAME,
        kind: "expense",
        archived: false,
        fixed: false,
      }),
    );
    expect(await handler(input, deps())).toMatchObject({ ok: true });
    expect(useCase).toHaveBeenCalledWith(identity, input);
    const entry = JSON.parse(lines[0]!) as Record<string, unknown>;
    expect(entry).toMatchObject({ route, outcome: "ok", correlationId: CORRELATION });
    expect(typeof entry.durationMs).toBe("number");
    expect(lines.join("")).not.toContain(SECRET_NAME);
  });
});

describe("category handler results", () => {
  const create = { organizerId: ORGANIZER, kind: "expense", name: "Pet" };

  it.each([
    ["CONFLICT", "category.duplicate", "conflict", "Essa categoria já existe"],
    [
      "CONFLICT",
      "category.duplicateArchived",
      "conflict",
      "Essa categoria já existe. Ela está arquivada: restaure-a.",
    ],
    ["VALIDATION", "category.nameTooLong", "validation", "Use até 40 caracteres"],
    ["VALIDATION", "category.fixed", "validation", "A categoria Outras não pode ser alterada"],
    ["NOT_FOUND", "organizer.not_found", "not_found", "Não encontrado."],
  ] as const)("maps %s %s to its message", async (code, reason, kind, message) => {
    vi.mocked(createCategoryFor).mockResolvedValue(fail(code, reason));
    expect(await handleCreateCategory(create, deps())).toEqual({
      ok: false,
      kind,
      reason,
      message,
    });
    expect(JSON.parse(lines[0]!)).toMatchObject({ route: "category.create", outcome: code });
  });

  it("answers an unexpected failure with the correlation id only, without the name", async () => {
    vi.mocked(createCategoryFor).mockRejectedValue(new TypeError(`insert of ${SECRET_NAME}`));
    expect(await handleCreateCategory({ ...create, name: SECRET_NAME }, deps())).toEqual({
      ok: false,
      kind: "unexpected",
      message: "Algo deu errado. Tente de novo.",
      correlationId: CORRELATION,
    });
    expect(lines.join("")).not.toContain(SECRET_NAME);
  });
});
