// Work 261209-usability-quick-wins (FR1.1 to FR1.3): the toast of the quick record.
import { describe, expect, it } from "vitest";
import { invoiceMonth } from "@/cards/domain/invoice-month";
import { recordedToastOf } from "./recorded-toast";

const NUBANK = "00000000-0000-4000-8000-0000000000cc";
// The Nubank closes on the 5th; on 09/12/2026 a purchase goes to the invoice of January 2027.
const MONTH = invoiceMonth("2026-12-09", 5);

describe("recordedToastOf (FR1)", () => {
  it("uses the invoice month of the domain rule for the acceptance example", () => {
    expect(MONTH).toBe("2027-01");
  });

  it("keeps Gasto registrado. without a link for an expense without a card (FR1.3)", () => {
    expect(recordedToastOf({ card: null })).toEqual({
      message: "Gasto registrado.",
      invoiceHref: null,
    });
  });

  it("names the invoice of a purchase without installments and links to it (FR1.1, FR1.2)", () => {
    expect(
      recordedToastOf({ card: { cardId: NUBANK, invoiceMonth: MONTH, installmentCount: null } }),
    ).toEqual({
      message: "Compra lançada na fatura de jan/2027.",
      invoiceHref: `/cartoes/${NUBANK}/fatura?mes=2027-01`,
    });
  });

  it("says where the installments start (FR1.1)", () => {
    expect(
      recordedToastOf({ card: { cardId: NUBANK, invoiceMonth: MONTH, installmentCount: 3 } }),
    ).toEqual({
      message: "3 parcelas a partir da fatura de jan/2027.",
      invoiceHref: `/cartoes/${NUBANK}/fatura?mes=2027-01`,
    });
  });

  it("names December for a purchase up to the closing day", () => {
    const month = invoiceMonth("2026-12-05", 5);
    expect(
      recordedToastOf({ card: { cardId: NUBANK, invoiceMonth: month, installmentCount: null } })
        .message,
    ).toBe("Compra lançada na fatura de dez/2026.");
  });
});
