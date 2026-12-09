import { describe, expect, it } from "vitest";
import { countingMonth, invoiceMonth } from "./invoice-month";

describe("BR3.3 invoice month", () => {
  it("a purchase up to the closing day is in the month of its date; after it, the next", () => {
    expect(invoiceMonth("2026-03-25", 25)).toBe("2026-03");
    expect(invoiceMonth("2026-03-26", 25)).toBe("2026-04");
    expect(invoiceMonth("2026-03-01", 1)).toBe("2026-03");
    expect(invoiceMonth("2026-03-02", 1)).toBe("2026-04");
  });

  it("closing 31 in February closes on the month's last day", () => {
    expect(invoiceMonth("2026-02-28", 31)).toBe("2026-02");
    expect(invoiceMonth("2028-02-29", 31)).toBe("2028-02");
    expect(invoiceMonth("2028-02-28", 29)).toBe("2028-02");
    expect(invoiceMonth("2026-04-30", 31)).toBe("2026-04");
  });

  it("turns the year", () => {
    expect(invoiceMonth("2026-12-20", 15)).toBe("2027-01");
    expect(invoiceMonth("2026-12-31", 31)).toBe("2026-12");
  });
});

describe("Q1 counting month", () => {
  it("is the invoice month of a card purchase, else the month of the date", () => {
    expect(countingMonth("2026-03-26", "2026-04")).toBe("2026-04");
    expect(countingMonth("2026-03-26", null)).toBe("2026-03");
  });
});
