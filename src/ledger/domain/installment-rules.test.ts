import { describe, expect, it } from "vitest";
import {
  firstInstallmentMonth,
  installmentPreview,
  installmentSchedule,
  shortMonth,
  validateInstallments,
} from "./installment-rules";

// Intl writes a no-break space after "R$".
const NBSP = " ";

describe("BR17.1 validation", () => {
  const valid = { kind: "expense" as const, totalAmountCents: 150_000, installmentCount: 10 };

  it("accepts an expense in 2 to 24 installments of at least 1 cent", () => {
    expect(validateInstallments(valid)).toMatchObject({ ok: true });
    expect(validateInstallments({ ...valid, installmentCount: 2 })).toMatchObject({ ok: true });
    expect(
      validateInstallments({ ...valid, totalAmountCents: 24, installmentCount: 24 }),
    ).toMatchObject({ ok: true });
  });

  it.each([
    [{ installmentCount: 1 }, "installments.count"],
    [{ installmentCount: 25 }, "installments.count"],
    [{ installmentCount: 2.5 }, "installments.count"],
    [{ totalAmountCents: 23, installmentCount: 24 }, "installments.tooSmall"],
    [{ totalAmountCents: 1_000_000_000 }, "amount.max"],
    [{ kind: "income" as const }, "installments.expenseOnly"],
    [{ recurring: true }, "installments.notRecurring"],
  ])("refuses %j with %s", (change, reason) => {
    expect(validateInstallments({ ...valid, ...change })).toMatchObject({ error: { reason } });
  });
});

describe("BR17.2 month of the first installment", () => {
  it("is the purchase month up to the closing day, and the next month after it", () => {
    expect(firstInstallmentMonth("2026-11-05", 5)).toBe("2026-11");
    expect(firstInstallmentMonth("2026-11-06", 5)).toBe("2026-12");
    expect(firstInstallmentMonth("2026-12-20", 10)).toBe("2027-01");
  });

  it("uses the last day as the closing day 31 of shorter months", () => {
    expect(firstInstallmentMonth("2027-02-28", 31)).toBe("2027-02");
    expect(firstInstallmentMonth("2026-04-30", 31)).toBe("2026-04");
  });
});

describe("BR17.2, BR17.3 schedule", () => {
  it("puts each installment on the purchase day of its month, splitting the total exactly", () => {
    expect(
      installmentSchedule({
        purchasedOn: "2027-01-31",
        closingDay: 10,
        totalAmountCents: 10_000,
        installmentCount: 3,
      }),
    ).toEqual([
      { number: 1, month: "2027-02", occurredOn: "2027-02-28", amountCents: 3333 },
      { number: 2, month: "2027-03", occurredOn: "2027-03-31", amountCents: 3333 },
      { number: 3, month: "2027-04", occurredOn: "2027-04-30", amountCents: 3334 },
    ]);
  });
});

describe("BR17.4 preview", () => {
  it("shows the count, the amount and the months", () => {
    const schedule = installmentSchedule({
      purchasedOn: "2026-11-02",
      closingDay: 5,
      totalAmountCents: 150_000,
      installmentCount: 10,
    });
    expect(installmentPreview(schedule)).toBe(
      `10 parcelas de R$${NBSP}150,00, de nov/2026 a ago/2027`,
    );
  });

  it("names the last one when it differs: 3 parcelas de R$ 33,33 (a última R$ 33,34)", () => {
    const schedule = installmentSchedule({
      purchasedOn: "2026-11-02",
      closingDay: 5,
      totalAmountCents: 10_000,
      installmentCount: 3,
    });
    expect(installmentPreview(schedule)).toBe(
      `3 parcelas de R$${NBSP}33,33 (a última R$${NBSP}33,34), de nov/2026 a jan/2027`,
    );
  });

  it("writes the short month names and answers empty for no installment", () => {
    expect(shortMonth("2027-03")).toBe("mar/2027");
    expect(shortMonth("2026-12")).toBe("dez/2026");
    expect(installmentPreview([])).toBe("");
  });
});
