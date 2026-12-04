import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  archiveCardFor,
  createCardFor,
  restoreCardFor,
  updateCardFor,
} from "@/app/_server/ledger-use-cases";
import { fail, ok } from "@/shared-kernel/result";
import {
  handleArchiveCard,
  handleCreateCard,
  handleRestoreCard,
  handleUpdateCard,
} from "./card-handlers";

vi.mock("@/app/_server/ledger-use-cases", () => ({
  archiveCardFor: vi.fn(),
  createCardFor: vi.fn(),
  restoreCardFor: vi.fn(),
  updateCardFor: vi.fn(),
}));
vi.mock("@/platform/db/server-call", () => ({ withServerCall: vi.fn(async () => {}) }));

const ORIGIN = "http://localhost:3000";
const CARD = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const SECRET_NAME = "Cartão da Ana";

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

const HANDLERS = [
  ["card.create", handleCreateCard, createCardFor, { name: SECRET_NAME, closingDay: 5 }],
  [
    "card.rename",
    handleUpdateCard,
    updateCardFor,
    { cardId: CARD, name: SECRET_NAME, closingDay: 7 },
  ],
  ["card.archive", handleArchiveCard, archiveCardFor, { cardId: CARD }],
  ["card.restore", handleRestoreCard, restoreCardFor, { cardId: CARD }],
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
  for (const fn of [createCardFor, updateCardFor, archiveCardFor, restoreCardFor]) {
    vi.mocked(fn).mockReset();
  }
});

describe.each(HANDLERS)("%s", (route, handler, useCase, input) => {
  it("refuses another origin and a missing session with no effect (NFR14.5)", async () => {
    expect(await handler(input, deps({ origin: "https://evil.example" }))).toMatchObject({
      kind: "forbidden",
    });
    expect(await handler(input, deps({ signedOut: true }))).toMatchObject({
      kind: "unauthenticated",
    });
    expect(useCase).not.toHaveBeenCalled();
  });

  it(`logs ${route} and never the card's name or id (NFR7.10, NFR13.11)`, async () => {
    vi.mocked(useCase).mockResolvedValue(
      ok({ cardId: CARD, name: SECRET_NAME, closingDay: 5, archived: false }),
    );
    expect(await handler(input, deps())).toMatchObject({ ok: true });
    expect(JSON.parse(lines[0]!)).toMatchObject({ route, outcome: "ok" });
    expect(lines.join("")).not.toContain(SECRET_NAME);
    expect(lines.join("")).not.toContain(CARD);
  });
});

describe("card handler results", () => {
  it.each([
    ["VALIDATION", "card.closingDay", "validation", "Informe um dia entre 1 e 31"],
    ["VALIDATION", "card.nameRequired", "validation", "Informe um nome"],
    ["NOT_FOUND", "card.not_found", "not_found", "Não encontrado."],
  ] as const)("maps %s %s to its message", async (code, reason, kind, message) => {
    vi.mocked(createCardFor).mockResolvedValue(fail(code, reason));
    expect(await handleCreateCard({ name: "Inter", closingDay: 40 }, deps())).toEqual({
      ok: false,
      kind,
      reason,
      message,
    });
  });

  it("refuses a fractional closing day before the domain", async () => {
    expect(await handleCreateCard({ name: "Inter", closingDay: 5.5 }, deps())).toMatchObject({
      reason: "input",
      message: "Confira os dados e tente de novo.",
    });
    expect(createCardFor).not.toHaveBeenCalled();
  });
});
