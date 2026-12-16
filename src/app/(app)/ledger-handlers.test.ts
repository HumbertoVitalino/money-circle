import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  answerConfirmationFor,
  changeOwnershipFor,
  decideRefusedFor,
  deleteTransactionFor,
  editPurchaseFor,
  editTransactionFor,
  endRecurringFor,
  loadPanelRecordFor,
  loadRecordOptionsFor,
  panelRecordWith,
  undoTransactionFor,
} from "@/app/_server/ledger-use-cases";
import { recordTransactionFor } from "@/app/_server/use-cases";
import { createMemoryCookieJar } from "@/platform/auth/cookies";
import { SessionRevokedError } from "@/platform/db/errors";
import { fail, ok } from "@/shared-kernel/result";
import { addCard, ANA, createLedgerWorld } from "@/testing/ledger-harness";
import { handleRecordTransaction } from "./app-handlers";
import {
  handleChangeOwnership,
  handleConfirmExpense,
  handleDecideRefused,
  handleDeletePurchase,
  handleDeleteTransaction,
  handleEditPurchase,
  handleEditTransaction,
  handleEndSeries,
  handleRecordOptions,
  handleRefuseExpense,
  handleUndoTransaction,
  panelRecordContext,
} from "./ledger-handlers";

vi.mock("@/app/_server/ledger-use-cases", async (importOriginal) => ({
  answerConfirmationFor: vi.fn(),
  changeOwnershipFor: vi.fn(),
  decideRefusedFor: vi.fn(),
  deleteTransactionFor: vi.fn(),
  editPurchaseFor: vi.fn(),
  editTransactionFor: vi.fn(),
  endRecurringFor: vi.fn(),
  loadPanelRecordFor: vi.fn(),
  loadRecordOptionsFor: vi.fn(),
  undoTransactionFor: vi.fn(),
  // Work 261209-usability-quick-wins (FR3): the real reading over the in-memory ports.
  panelRecordWith: (await importOriginal<typeof import("@/app/_server/ledger-use-cases")>())
    .panelRecordWith,
}));
vi.mock("@/app/_server/use-cases", () => ({ recordTransactionFor: vi.fn() }));
vi.mock("@/platform/db/server-call", () => ({ withServerCall: vi.fn(async () => {}) }));

const ORIGIN = "http://localhost:3000";
const ORGANIZER = "0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const TRANSACTION = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
const OTHER = "8b3c7d2e-3f40-4b6c-9d0e-2f3a4b5c6d7e";
const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const SECRET = "Presente da Ana";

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

const target = { organizerId: ORGANIZER, transactionId: TRANSACTION };
const edit = {
  ...target,
  amountCents: 123_456,
  categoryId: OTHER,
  occurredOn: "2026-11-20",
  description: SECRET,
};
const HANDLERS = [
  [
    "transaction.record",
    handleRecordTransaction,
    recordTransactionFor,
    {
      organizerId: ORGANIZER,
      amountCents: 123_456,
      categoryId: OTHER,
      idempotencyKey: TRANSACTION,
      kind: "income",
      occurredOn: "2026-11-20",
      description: SECRET,
      recurring: true,
    },
  ],
  ["transaction.undo", handleUndoTransaction, undoTransactionFor, target],
  ["transaction.edit", handleEditTransaction, editTransactionFor, edit],
  ["series.edit", handleEditTransaction, editTransactionFor, { ...edit, scope: "forward" }],
  // Intent 261206, U3 (NFR7.13): "de quem é" changed alone, and the decision on a refused one.
  [
    "transaction.ownership",
    handleChangeOwnership,
    changeOwnershipFor,
    { ...target, ownership: { ownership: "member", ownerMembershipId: OTHER }, scope: "forward" },
  ],
  [
    "transaction.ownership",
    handleDecideRefused,
    decideRefusedFor,
    { ...target, decision: "author", scope: "only" },
  ],
  [
    "transaction.edit",
    handleEditTransaction,
    editTransactionFor,
    { ...edit, ownership: { ownership: "author", ownerMembershipId: null } },
  ],
  [
    "installment.edit",
    handleEditPurchase,
    editPurchaseFor,
    {
      organizerId: ORGANIZER,
      purchaseId: TRANSACTION,
      totalAmountCents: 123_456,
      installmentCount: 3,
      purchasedOn: "2026-11-20",
      categoryId: OTHER,
      description: SECRET,
      cardId: OTHER,
    },
  ],
  ["transaction.delete", handleDeleteTransaction, deleteTransactionFor, target],
  ["series.end", handleDeleteTransaction, deleteTransactionFor, { ...target, scope: "forward" }],
  ["installment.delete", handleDeletePurchase, deleteTransactionFor, target],
  [
    "series.end",
    handleEndSeries,
    endRecurringFor,
    { organizerId: ORGANIZER, seriesId: TRANSACTION, fromMonth: "2026-12" },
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
  for (const fn of [
    recordTransactionFor,
    undoTransactionFor,
    editTransactionFor,
    editPurchaseFor,
    deleteTransactionFor,
    endRecurringFor,
    loadRecordOptionsFor,
    loadPanelRecordFor,
    changeOwnershipFor,
    answerConfirmationFor,
    decideRefusedFor,
  ]) {
    vi.mocked(fn).mockReset();
  }
});

describe.each(HANDLERS)("%s", (route, handler, useCase, input) => {
  it("refuses another origin and a missing session with no effect (NFR14.5)", async () => {
    for (const origin of ["https://evil.example", null]) {
      expect(await handler(input as never, deps({ origin }))).toMatchObject({
        ok: false,
        kind: "forbidden",
      });
    }
    expect(await handler(input as never, deps({ signedOut: true }))).toMatchObject({
      ok: false,
      kind: "unauthenticated",
    });
    expect(useCase).not.toHaveBeenCalled();
  });

  it("refuses an invalid input before the domain", async () => {
    for (const invalid of [null, {}, { ...input, organizerId: "x" }]) {
      expect(await handler(invalid as never, deps())).toMatchObject({
        ok: false,
        kind: "validation",
        reason: "input",
      });
    }
    expect(useCase).not.toHaveBeenCalled();
  });

  it("answers 'Sua sessão terminou' and clears the session cookies when the session was revoked (BR21.22)", async () => {
    vi.mocked(useCase).mockRejectedValue(new SessionRevokedError());
    const jar = createMemoryCookieJar([
      { name: "sb-ref-auth-token", value: "token" },
      { name: "theme", value: "dark" },
    ]);
    expect(await handler(input as never, { ...deps(), jar })).toEqual({
      ok: false,
      kind: "unauthenticated",
      reason: "session_revoked",
      message: "Sua sessão terminou. Entre de novo para continuar.",
    });
    expect(jar.getAll()).toEqual([{ name: "theme", value: "dark" }]);
    expect(JSON.parse(lines[0]!)).toMatchObject({ route, outcome: "UNAUTHENTICATED" });
  });

  it(`logs ${route} with its outcome and never the description, amount or ids (NFR7.10, NFR13.11)`, async () => {
    vi.mocked(useCase).mockResolvedValue(ok({}) as never);
    expect(await handler(input as never, deps())).toMatchObject({ ok: true });
    expect(useCase).toHaveBeenCalledWith(identity, input);
    const entry = JSON.parse(lines[0]!) as Record<string, unknown>;
    expect(entry).toMatchObject({ route, outcome: "ok", correlationId: CORRELATION });
    const written = lines.join("");
    for (const secret of [SECRET, "123456", ORGANIZER, TRANSACTION, OTHER]) {
      expect(written).not.toContain(secret);
    }
  });
});

describe("ledger handler results", () => {
  it.each([
    ["VALIDATION", "undo.expired", "validation", "Não dá mais para desfazer. Edite o lançamento."],
    ["FORBIDDEN", "undo.notAuthor", "forbidden", "Não dá mais para desfazer. Edite o lançamento."],
    ["NOT_FOUND", "transaction.not_found", "not_found", "Este lançamento não existe mais."],
  ] as const)("maps %s %s to its message", async (code, reason, kind, message) => {
    vi.mocked(undoTransactionFor).mockResolvedValue(fail(code, reason));
    expect(await handleUndoTransaction(target, deps())).toEqual({
      ok: false,
      kind,
      reason,
      message,
    });
    expect(JSON.parse(lines[0]!)).toMatchObject({ outcome: code });
  });

  it("maps the validation reasons of the record to their pt-BR texts", async () => {
    vi.mocked(recordTransactionFor).mockResolvedValue(fail("VALIDATION", "date.tooFar"));
    expect(
      await handleRecordTransaction(
        {
          organizerId: ORGANIZER,
          amountCents: 100,
          categoryId: OTHER,
          idempotencyKey: TRANSACTION,
        },
        deps(),
      ),
    ).toMatchObject({ kind: "validation", message: "Escolha uma data até 12 meses à frente" });
  });

  it("answers an unexpected failure with the correlation code", async () => {
    vi.mocked(deleteTransactionFor).mockRejectedValue(new Error(`failed for ${SECRET}`));
    expect(await handleDeleteTransaction(target, deps())).toMatchObject({
      ok: false,
      kind: "unexpected",
      correlationId: CORRELATION,
    });
    expect(lines.join("")).not.toContain(SECRET);
  });

  it("loads the categories of another organizer for the quick record", async () => {
    vi.mocked(loadRecordOptionsFor).mockResolvedValue(
      ok({ organizerId: ORGANIZER, expense: [], people: null }),
    );
    expect(await handleRecordOptions({ organizerId: ORGANIZER }, deps())).toMatchObject({
      ok: true,
      value: { organizerId: ORGANIZER },
    });
    expect(await handleRecordOptions({ organizerId: "x" }, deps())).toMatchObject({
      kind: "validation",
    });
    expect(JSON.parse(lines[0]!)).toMatchObject({ route: "action:recordOptions" });
  });
});

// Work 261209-usability-quick-wins (FR3.1, FR3.2, NFR3): the context of the (+) of the panel.
describe("panel record context", () => {
  async function anaWorld() {
    const w = await createLedgerWorld();
    const ana = w.depsFor(ANA);
    const nubank = await addCard(w, ANA, { name: "Nubank", closingDay: 5 });
    const inter = await addCard(w, ANA, { name: "Inter", closingDay: 20 });
    const archived = await ana.cards.archiveCard(inter);
    if (!archived.ok) throw new Error("setup failed: archive");
    return { w, ana, nubank };
  }

  it("reads the organizers, the Pessoal and only the active cards through the ports", async () => {
    const { w, ana, nubank } = await anaWorld();
    const context = await panelRecordWith({ organizers: ana.organizers, cards: ana.cards });
    expect(context.ok).toBe(true);
    if (!context.ok) return;
    expect(context.value.personalOrganizerId).toBe(w.pessoal);
    expect(context.value.organizers.map((o) => o.organizerId).sort()).toEqual(
      [w.pessoal, w.casa].sort(),
    );
    expect(context.value.cards.map((card) => [card.cardId, card.name])).toEqual([
      [nubank, "Nubank"],
    ]);
  });

  it("passes a failure of the organizers on without reading the cards", async () => {
    const listMyCards = vi.fn();
    const context = await panelRecordWith({
      organizers: { listMyOrganizers: async () => fail("FORBIDDEN", "organizer.forbidden") },
      cards: { listMyCards },
    });
    expect(context).toMatchObject({ ok: false });
    expect(listMyCards).not.toHaveBeenCalled();
  });

  it("answers NOT_FOUND without a Pessoal", async () => {
    const context = await panelRecordWith({
      organizers: { listMyOrganizers: async () => ok([]) },
      cards: { listMyCards: async () => ok([]) },
    });
    expect(context).toMatchObject({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("returns the organizers and the active cards to the signed-in person, logging only the code", async () => {
    const { w, ana } = await anaWorld();
    vi.mocked(loadPanelRecordFor).mockImplementation(() =>
      panelRecordWith({ organizers: ana.organizers, cards: ana.cards }),
    );
    const result = await panelRecordContext(deps());
    expect(result).toMatchObject({ ok: true, value: { personalOrganizerId: w.pessoal } });
    expect(result.ok && result.value.cards.map((card) => card.name)).toEqual(["Nubank"]);
    expect(loadPanelRecordFor).toHaveBeenCalledWith(identity);
    expect(JSON.parse(lines[0]!)).toMatchObject({
      route: "action:panelRecordContext",
      outcome: "ok",
    });
    expect(lines.join("")).not.toContain(w.pessoal);
  });

  it("refuses a missing session and another origin before reading anything", async () => {
    expect(await panelRecordContext(deps({ signedOut: true }))).toMatchObject({
      ok: false,
      kind: "unauthenticated",
      message: "Sua sessão terminou. Entre de novo.",
    });
    expect(await panelRecordContext(deps({ origin: "https://evil.example" }))).toMatchObject({
      ok: false,
      kind: "forbidden",
    });
    expect(loadPanelRecordFor).not.toHaveBeenCalled();
  });

  it("answers an unexpected failure with the correlation code", async () => {
    vi.mocked(loadPanelRecordFor).mockRejectedValue(new Error("boom"));
    expect(await panelRecordContext(deps())).toMatchObject({
      ok: false,
      kind: "unexpected",
      correlationId: CORRELATION,
    });
  });
});

// Intent 261206, U3 (BR2.3, BR2.4; NFR2.20, NFR3.15, NFR3.16, NFR7.13, NFR7.14).
describe.each([
  ["transaction.confirm", handleConfirmExpense, "confirmed"],
  ["transaction.refuse", handleRefuseExpense, "refused"],
] as const)("%s", (route, handler, answer) => {
  const input = { ...target, revision: 4 };

  it("sends the answer with the revision the screen read and logs only the code", async () => {
    vi.mocked(answerConfirmationFor).mockResolvedValue(ok({}) as never);
    expect(await handler(input, deps())).toMatchObject({ ok: true });
    expect(answerConfirmationFor).toHaveBeenCalledWith(identity, { ...input, answer });
    expect(JSON.parse(lines[0]!)).toMatchObject({ route, outcome: "ok" });
    for (const secret of [ORGANIZER, TRANSACTION]) expect(lines.join("")).not.toContain(secret);
  });

  it("refuses another origin, a missing session and an invalid revision before the domain", async () => {
    expect(await handler(input, deps({ origin: "https://evil.example" }))).toMatchObject({
      kind: "forbidden",
    });
    expect(await handler(input, deps({ signedOut: true }))).toMatchObject({
      kind: "unauthenticated",
    });
    for (const revision of [-1, 1.5, "4", null]) {
      expect(await handler({ ...target, revision } as never, deps())).toMatchObject({
        kind: "validation",
        reason: "input",
      });
    }
    expect(answerConfirmationFor).not.toHaveBeenCalled();
  });

  it.each([
    [
      "confirmation.stale",
      "O gasto mudou depois que você abriu. Confira o valor e responda de novo.",
    ],
    ["confirmation.answered", "Este gasto já foi respondido. Atualize a página."],
  ])("maps CONFLICT %s to its text", async (reason, message) => {
    vi.mocked(answerConfirmationFor).mockResolvedValue(fail("CONFLICT", reason));
    expect(await handler(input, deps())).toEqual({ ok: false, kind: "conflict", reason, message });
    expect(JSON.parse(lines[0]!)).toMatchObject({ route, outcome: "CONFLICT" });
  });

  it("says 'Gasto não encontrado.' for NOT_FOUND, never whether it exists", async () => {
    vi.mocked(answerConfirmationFor).mockResolvedValue(fail("NOT_FOUND", "transaction.not_found"));
    expect(await handler(input, deps())).toMatchObject({
      kind: "not_found",
      message: "Gasto não encontrado.",
    });
  });

  it("answers an unexpected failure with the correlation code", async () => {
    vi.mocked(answerConfirmationFor).mockRejectedValue(new Error("boom"));
    expect(await handler(input, deps())).toMatchObject({
      kind: "unexpected",
      correlationId: CORRELATION,
    });
  });
});

describe("ownership handler results (intent 261206 U3)", () => {
  it("maps VALIDATION ownership.memberInvalid, refuses a decision out of the list and an unknown kind", async () => {
    vi.mocked(changeOwnershipFor).mockResolvedValue(fail("VALIDATION", "ownership.memberInvalid"));
    expect(
      await handleChangeOwnership(
        { ...target, ownership: { ownership: "member", ownerMembershipId: OTHER } },
        deps(),
      ),
    ).toMatchObject({
      kind: "validation",
      reason: "ownership.memberInvalid",
      message: "Essa pessoa não está mais no organizador.",
    });
    expect(
      await handleChangeOwnership(
        { ...target, ownership: { ownership: "individual", ownerMembershipId: null } } as never,
        deps(),
      ),
    ).toMatchObject({ reason: "input" });
    expect(
      await handleDecideRefused({ ...target, decision: "delete" } as never, deps()),
    ).toMatchObject({ reason: "input" });
    expect(decideRefusedFor).not.toHaveBeenCalled();
  });

  it("maps CONFLICT confirmation.answered of a decision", async () => {
    vi.mocked(decideRefusedFor).mockResolvedValue(fail("CONFLICT", "confirmation.answered"));
    expect(await handleDecideRefused({ ...target, decision: "split" }, deps())).toMatchObject({
      kind: "conflict",
      message: "Este gasto já foi respondido. Atualize a página.",
    });
  });
});

describe("the Pago com of the record and of the edit (intent 261206 U7)", () => {
  const BENEFIT = "5e6f7081-92a3-4bcd-8ef0-1a2b3c4d5e6f";
  const record = {
    organizerId: ORGANIZER,
    amountCents: 6_000,
    categoryId: OTHER,
    idempotencyKey: TRANSACTION,
    ownership: { ownership: "author" as const, ownerMembershipId: null },
  };

  it("passes the benefit of the record and of the edit as it came, and null for Conta ou cartão (F4, F5)", async () => {
    vi.mocked(recordTransactionFor).mockResolvedValue(ok({}) as never);
    await handleRecordTransaction({ ...record, paidWithBenefitId: BENEFIT }, deps());
    expect(recordTransactionFor).toHaveBeenCalledWith(identity, {
      ...record,
      paidWithBenefitId: BENEFIT,
    });
    vi.mocked(editTransactionFor).mockResolvedValue(ok({}) as never);
    await handleEditTransaction({ ...edit, paidWithBenefitId: null }, deps());
    expect(editTransactionFor).toHaveBeenCalledWith(identity, { ...edit, paidWithBenefitId: null });
  });

  it("refuses a benefit id that is not a uuid before the domain", async () => {
    expect(
      await handleRecordTransaction({ ...record, paidWithBenefitId: "vr" }, deps()),
    ).toMatchObject({ kind: "validation", reason: "input" });
    expect(await handleEditTransaction({ ...edit, paidWithBenefitId: "VR" }, deps())).toMatchObject(
      { kind: "validation", reason: "input" },
    );
    expect(recordTransactionFor).not.toHaveBeenCalled();
    expect(editTransactionFor).not.toHaveBeenCalled();
  });

  it("answers benefit.notUsable with its text and logs VALIDATION without the benefit (NFR7.32)", async () => {
    vi.mocked(recordTransactionFor).mockResolvedValue(fail("VALIDATION", "benefit.notUsable"));
    expect(
      await handleRecordTransaction({ ...record, paidWithBenefitId: BENEFIT }, deps()),
    ).toEqual({
      ok: false,
      kind: "validation",
      reason: "benefit.notUsable",
      message: "Escolha um benefício seu e ativo.",
    });
    expect(JSON.parse(lines[0]!)).toMatchObject({
      route: "transaction.record",
      outcome: "VALIDATION",
    });
    expect(lines.join("")).not.toContain(BENEFIT);
  });

  it("asks to change the Pago com first when the edit changes what the mark allows (NFR3.54)", async () => {
    vi.mocked(editTransactionFor).mockResolvedValue(fail("VALIDATION", "paidWith.changeFirst"));
    expect(
      await handleEditTransaction(
        { ...edit, ownership: { ownership: "split", ownerMembershipId: null } },
        deps(),
      ),
    ).toMatchObject({
      kind: "validation",
      reason: "paidWith.changeFirst",
      message: "Troque o Pago com antes de mudar isso.",
    });
  });
});
