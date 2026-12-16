import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  answerCardInviteFor,
  archiveCardFor,
  cancelCardInviteFor,
  createCardFor,
  deleteInvoicePaymentFor,
  deleteInvoiceTransferFor,
  endCardShareFor,
  inviteToCardFor,
  loadEligibleGuestsFor,
  recordInvoicePaymentFor,
  recordInvoiceTransferFor,
  restoreCardFor,
  updateCardFor,
} from "@/app/_server/card-use-cases";
import { fail, ok } from "@/shared-kernel/result";
import {
  handleAnswerCardInvite,
  handleArchiveCard,
  handleCancelCardInvite,
  handleCreateCard,
  handleDeleteInvoicePayment,
  handleDeleteInvoiceTransfer,
  handleEndCardShare,
  handleInviteToCard,
  handleLoadEligibleGuests,
  handleRecordInvoicePayment,
  handleRecordInvoiceTransfer,
  handleRestoreCard,
  handleUpdateCard,
} from "./card-handlers";

vi.mock("@/app/_server/card-use-cases", () => ({
  answerCardInviteFor: vi.fn(),
  archiveCardFor: vi.fn(),
  cancelCardInviteFor: vi.fn(),
  createCardFor: vi.fn(),
  deleteInvoicePaymentFor: vi.fn(),
  deleteInvoiceTransferFor: vi.fn(),
  endCardShareFor: vi.fn(),
  inviteToCardFor: vi.fn(),
  loadEligibleGuestsFor: vi.fn(),
  recordInvoicePaymentFor: vi.fn(),
  recordInvoiceTransferFor: vi.fn(),
  restoreCardFor: vi.fn(),
  updateCardFor: vi.fn(),
}));
vi.mock("@/platform/db/server-call", () => ({ withServerCall: vi.fn(async () => {}) }));

const ORIGIN = "http://localhost:3000";
const CARD = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";
const GUEST = "2b3c4d5e-6f70-4a8b-9c0d-1e2f3a4b5c6d";
const RECORD = "3c4d5e6f-7081-4b9c-8d1e-2f3a4b5c6d7e";
const KEY = "4d5e6f70-8192-4cad-9e2f-3a4b5c6d7e8f";
const CORRELATION = "9f1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d";
const SECRET_NAME = "Cartão da Ana";
const MONTH = "2026-12";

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

const CARD_V1 = {
  cardId: CARD,
  name: SECRET_NAME,
  closingDay: 5,
  role: "owner" as const,
  share: null,
  archived: false,
  currentInvoice: { invoiceMonth: MONTH, totalCents: 12_345, status: "open" as const },
};
const RECORDED = { recordId: RECORD, replayed: false, overCents: 0 };

const PAYMENT = {
  cardId: CARD,
  month: MONTH,
  amount: "1.234,56",
  paidOn: "2026-12-08",
  idempotencyKey: KEY,
};
const TRANSFER = {
  cardId: CARD,
  month: MONTH,
  amount: "80,00",
  transferredOn: "2026-12-08",
  idempotencyKey: KEY,
};

/** Route, handler, use case, a valid input, the use case's answer and the fields it logs. */
const HANDLERS = [
  [
    "card.create",
    handleCreateCard,
    createCardFor,
    { name: SECRET_NAME, closingDay: 5 },
    ok(CARD_V1),
    { cardId: CARD },
  ],
  [
    "card.update",
    handleUpdateCard,
    updateCardFor,
    { cardId: CARD, name: SECRET_NAME, closingDay: 7 },
    ok(CARD_V1),
    { cardId: CARD },
  ],
  [
    "card.archive",
    handleArchiveCard,
    archiveCardFor,
    { cardId: CARD },
    ok(undefined),
    { cardId: CARD },
  ],
  [
    "card.restore",
    handleRestoreCard,
    restoreCardFor,
    { cardId: CARD },
    ok(undefined),
    { cardId: CARD },
  ],
  [
    "action:loadEligibleGuests",
    handleLoadEligibleGuests,
    loadEligibleGuestsFor,
    { cardId: CARD },
    ok([{ personId: GUEST, displayName: "Bia", organizerName: "Casa" }]),
    {},
  ],
  [
    "card_share.invite",
    handleInviteToCard,
    inviteToCardFor,
    { cardId: CARD, guestPersonId: GUEST },
    ok(undefined),
    { cardId: CARD },
  ],
  [
    "card_share.answer",
    handleAnswerCardInvite,
    answerCardInviteFor,
    { cardId: CARD, answer: "accept" },
    ok(undefined),
    { cardId: CARD, accepted: true },
  ],
  [
    "card_share.cancel",
    handleCancelCardInvite,
    cancelCardInviteFor,
    { cardId: CARD },
    ok(undefined),
    { cardId: CARD },
  ],
  [
    "card_share.end",
    handleEndCardShare,
    endCardShareFor,
    { cardId: CARD },
    ok({ endReason: "owner-stopped" }),
    { cardId: CARD, endReason: "owner-stopped" },
  ],
  [
    "invoice_payment.record",
    handleRecordInvoicePayment,
    recordInvoicePaymentFor,
    PAYMENT,
    ok(RECORDED),
    { cardId: CARD, month: MONTH, replayed: false },
  ],
  [
    "invoice_payment.delete",
    handleDeleteInvoicePayment,
    deleteInvoicePaymentFor,
    { cardId: CARD, paymentId: RECORD },
    ok(undefined),
    { cardId: CARD },
  ],
  [
    "invoice_transfer.record",
    handleRecordInvoiceTransfer,
    recordInvoiceTransferFor,
    TRANSFER,
    ok({ ...RECORDED, replayed: true }),
    { cardId: CARD, month: MONTH, replayed: true },
  ],
  [
    "invoice_transfer.delete",
    handleDeleteInvoiceTransfer,
    deleteInvoiceTransferFor,
    { cardId: CARD, transferId: RECORD },
    ok(undefined),
    { cardId: CARD },
  ],
] as const;

const USE_CASES = [
  answerCardInviteFor,
  archiveCardFor,
  cancelCardInviteFor,
  createCardFor,
  deleteInvoicePaymentFor,
  deleteInvoiceTransferFor,
  endCardShareFor,
  inviteToCardFor,
  loadEligibleGuestsFor,
  recordInvoicePaymentFor,
  recordInvoiceTransferFor,
  restoreCardFor,
  updateCardFor,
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

  it("refuses another origin and a missing session with no effect (NFR14.5)", async () => {
    expect(await call(input, deps({ origin: "https://evil.example" }))).toMatchObject({
      kind: "forbidden",
    });
    expect(await call(input, deps({ signedOut: true }))).toMatchObject({
      kind: "unauthenticated",
    });
    expect(useCase).not.toHaveBeenCalled();
  });

  it(`logs ${route} with its own fields and never a name, a value or a person (NFR7.22)`, async () => {
    mocked().mockResolvedValue(answer as never);
    expect(await call(input, deps())).toMatchObject({ ok: true });
    const line = JSON.parse(lines[0]!) as Record<string, unknown>;
    expect(line).toMatchObject({ route, outcome: "ok", ...fields });
    const text = lines.join("");
    expect(text).not.toContain(SECRET_NAME);
    expect(text).not.toContain(identity.personId);
    expect(text).not.toContain(GUEST);
    expect(text).not.toContain(RECORD);
    expect(text).not.toContain("123456");
    expect(text).not.toContain("Bia");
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

describe("card handler inputs", () => {
  it("turns the amount typed in reais into integer cents (never a float)", async () => {
    vi.mocked(recordInvoicePaymentFor).mockResolvedValue(ok(RECORDED));
    await handleRecordInvoicePayment(PAYMENT, deps());
    expect(recordInvoicePaymentFor).toHaveBeenCalledWith(expect.anything(), {
      cardId: CARD,
      month: MONTH,
      amountCents: 123_456,
      paidOn: "2026-12-08",
      idempotencyKey: KEY,
    });
    vi.mocked(recordInvoiceTransferFor).mockResolvedValue(ok(RECORDED));
    await handleRecordInvoiceTransfer(TRANSFER, deps());
    expect(recordInvoiceTransferFor).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ amountCents: 8_000, transferredOn: "2026-12-08" }),
    );
  });

  it.each([
    ["a malformed month", { ...PAYMENT, month: "2026-13" }],
    ["a malformed date", { ...PAYMENT, paidOn: "08/12/2026" }],
    ["a key that is not a uuid", { ...PAYMENT, idempotencyKey: "abc" }],
    ["a card id that is not a uuid", { ...PAYMENT, cardId: "c1" }],
  ])("refuses %s before the use case", async (_label, input) => {
    expect(await handleRecordInvoicePayment(input, deps())).toMatchObject({ reason: "input" });
    expect(recordInvoicePaymentFor).not.toHaveBeenCalled();
  });

  it("accepts only accept or refuse as an answer, and logs accepted false on a refusal", async () => {
    expect(await handleAnswerCardInvite({ cardId: CARD, answer: "maybe" }, deps())).toMatchObject({
      reason: "input",
    });
    vi.mocked(answerCardInviteFor).mockResolvedValue(ok(undefined));
    await handleAnswerCardInvite({ cardId: CARD, answer: "refuse" }, deps());
    expect(answerCardInviteFor).toHaveBeenCalledWith(expect.anything(), {
      cardId: CARD,
      answer: "refuse",
    });
    expect(JSON.parse(lines.at(-1)!)).toMatchObject({ accepted: false });
  });

  it("refuses a fractional closing day before the domain", async () => {
    expect(await handleCreateCard({ name: "Inter", closingDay: 5.5 }, deps())).toMatchObject({
      reason: "input",
    });
    expect(createCardFor).not.toHaveBeenCalled();
  });

  it("does not log the card id of an input that failed validation", async () => {
    await handleArchiveCard({ cardId: "not-a-uuid" }, deps());
    expect(JSON.parse(lines[0]!)).not.toHaveProperty("cardId");
  });
});

describe("card handler results", () => {
  it.each([
    ["VALIDATION", "card.closingDay", "validation", "Informe um dia entre 1 e 31"],
    ["NOT_FOUND", "card.not_found", "not_found", "Não encontrado."],
    [
      "CONFLICT",
      "card.conflict",
      "conflict",
      "Este cartão já tem um convite ou um compartilhamento.",
    ],
    [
      "VALIDATION",
      "amount.invalid",
      "validation",
      "Informe um valor entre R$ 0,01 e R$ 99.999.999,99",
    ],
    ["VALIDATION", "date.future", "validation", "A data não pode ser depois de hoje"],
    [
      "VALIDATION",
      "idempotency.mismatch",
      "validation",
      "Este envio já foi feito com outros dados. Recarregue a página.",
    ],
    ["VALIDATION", "something.else", "validation", "Algo deu errado. Tente de novo."],
  ] as const)("maps %s %s to its message", async (code, reason, kind, message) => {
    vi.mocked(inviteToCardFor).mockResolvedValue(fail(code, reason));
    expect(await handleInviteToCard({ cardId: CARD, guestPersonId: GUEST }, deps())).toEqual({
      ok: false,
      kind,
      reason,
      message,
    });
    expect(JSON.parse(lines[0]!)).toMatchObject({ route: "card_share.invite", outcome: code });
  });

  it("maps a payment or a transfer of another person to Não encontrado.", async () => {
    vi.mocked(deleteInvoicePaymentFor).mockResolvedValue(
      fail("NOT_FOUND", "invoice_payment.not_found"),
    );
    expect(
      await handleDeleteInvoicePayment({ cardId: CARD, paymentId: RECORD }, deps()),
    ).toMatchObject({ kind: "not_found", message: "Não encontrado." });
    vi.mocked(deleteInvoiceTransferFor).mockResolvedValue(
      fail("NOT_FOUND", "invoice_transfer.not_found"),
    );
    expect(
      await handleDeleteInvoiceTransfer({ cardId: CARD, transferId: RECORD }, deps()),
    ).toMatchObject({ kind: "not_found", message: "Não encontrado." });
  });

  it("answers unexpected with the correlation id when the use case throws", async () => {
    vi.mocked(endCardShareFor).mockRejectedValue(new Error("boom"));
    expect(await handleEndCardShare({ cardId: CARD }, deps())).toMatchObject({
      ok: false,
      correlationId: CORRELATION,
    });
    const line = JSON.parse(lines[0]!) as Record<string, unknown>;
    expect(line).toMatchObject({ route: "card_share.end", outcome: "unexpected" });
    expect(line).not.toHaveProperty("endReason");
  });
});
