import { describe, expect, it } from "vitest";
import {
  buildInvoice,
  type InvoiceCard,
  invoiceAddsUp,
  type InvoiceParts,
  InvoiceSumMismatch,
  invoiceStatus,
  leftOf,
  overWarning,
  recordedByLabel,
} from "./invoice";

const item = (amountCents: number) => ({
  transactionId: `t-${amountCents}`,
  occurredOn: "2026-12-02",
  description: null,
  categoryId: "c",
  amountCents,
  installment: null,
  organizerId: "o",
  organizerName: "Casa",
  organizerKind: "shared" as const,
  ownership: "split" as const,
  ownerDisplayName: null,
  confirmationStatus: null,
});

const parts = (overrides: Partial<InvoiceParts> = {}): InvoiceParts => ({
  totalCents: 50_000,
  visibleItems: [item(12_000), item(8_000)],
  notVisibleSumCents: 30_000,
  guestShareCents: 22_000,
  guestSharePartial: false,
  waitingOrganizers: [],
  paidCents: 0,
  transferredCents: 0,
  status: "open",
  payments: [],
  transfers: [],
  ...overrides,
});

const owner: InvoiceCard = {
  cardId: "card",
  name: "Nubank",
  role: "owner",
  activeShareLabel: "Ana",
};

describe("BR4.5 status", () => {
  it("open, partially paid and paid", () => {
    expect(invoiceStatus(100, 0)).toBe("open");
    expect(invoiceStatus(100, 99)).toBe("partially-paid");
    expect(invoiceStatus(100, 100)).toBe("paid");
    expect(invoiceStatus(100, 150)).toBe("paid");
    expect(invoiceStatus(0, 0)).toBe("open");
  });
});

describe("NFR3.36 what is left", () => {
  it("is never below zero", () => {
    expect(leftOf(100, 30)).toBe(70);
    expect(leftOf(100, 130)).toBe(0);
  });
});

describe("NFR3.34 invariant", () => {
  it("the visible items plus the summed line give the total", () => {
    expect(invoiceAddsUp(parts())).toBe(true);
    expect(invoiceAddsUp(parts({ notVisibleSumCents: 29_999 }))).toBe(false);
  });

  it("buildInvoice refuses an invoice that does not add up", () => {
    expect(() => buildInvoice(owner, "2026-12", parts({ totalCents: 1 }))).toThrow(
      InvoiceSumMismatch,
    );
  });
});

describe("buildInvoice (InvoiceV1)", () => {
  it("the owner's view: may record payments and transfers, with what is left", () => {
    const invoice = buildInvoice(
      owner,
      "2026-12",
      parts({
        paidCents: 20_000,
        transferredCents: 25_000,
        transfers: [
          {
            transferId: "x",
            transferredOn: "2026-12-05",
            amountCents: 25_000,
            recordedByLabel: "Ana",
            mine: false,
            current: true,
          },
        ],
      }),
    );
    expect(invoice).toMatchObject({
      cardName: "Nubank",
      role: "owner",
      status: "partially-paid",
      leftToPayCents: 30_000,
      leftToTransferCents: 0,
      canRecordPayment: true,
      canRecordTransfer: true,
    });
    expect(invoice.transfers[0]!.recordedByLabel).toBe("Ana");
  });

  it("the guest's view: no payment; transfers only with the active share", () => {
    const guest = buildInvoice(
      { ...owner, role: "guest", activeShareLabel: "Rafa" },
      "2026-12",
      parts(),
    );
    expect(guest).toMatchObject({
      canRecordPayment: false,
      canRecordTransfer: true,
      leftToTransferCents: 22_000,
    });
    const alone = buildInvoice({ ...owner, activeShareLabel: null }, "2026-12", parts());
    expect(alone).toMatchObject({ canRecordTransfer: false, leftToTransferCents: 0 });
  });
});

describe("labels and warnings", () => {
  it("'você' for the reader's own transfer, empty after an account deletion", () => {
    expect(recordedByLabel(true, null)).toBe("você");
    expect(recordedByLabel(false, null)).toBe("");
    expect(recordedByLabel(false, "Ana")).toBe("Ana");
  });

  it("BR5.2, BR6.5: a warning only when the record goes over", () => {
    expect(overWarning("payment", 0)).toBeNull();
    expect(overWarning("payment", 500)).toEqual({ reason: "invoice.paymentOver", overCents: 500 });
    expect(overWarning("transfer", 1)).toEqual({ reason: "invoice.transferOver", overCents: 1 });
  });
});
