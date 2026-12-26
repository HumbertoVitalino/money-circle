// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InvoiceMonthNav } from "./InvoiceMonthNav";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const CARD = "7a2b6c1d-2e3f-4a5b-8c9d-1e2f3a4b5c6d";

function renderNav(month: string) {
  return render(
    <InvoiceMonthNav cardId={CARD} month={month} currentMonth="2026-12" lastMonth="2028-12" />,
  );
}

describe("InvoiceMonthNav (R12, F10; NFR1.53)", () => {
  beforeEach(() => push.mockReset());

  it("shows the month asked in data-month and an empty status while nothing loads", () => {
    renderNav("2026-12");
    const nav = screen.getByTestId("invoice-month");
    expect(nav).toHaveAttribute("data-month", "2026-12");
    expect(nav).toHaveAttribute("aria-busy", "false");
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("goes to the invoice of the previous month of the same card", async () => {
    renderNav("2026-12");
    await userEvent.click(screen.getByTestId("month-previous"));
    expect(push).toHaveBeenCalledExactlyOnceWith(`/cartoes/${CARD}/fatura?mes=2026-11`);
  });

  it("goes on past the current month, where later installments fall (BR3.2)", async () => {
    renderNav("2026-12");
    await userEvent.click(screen.getByTestId("month-next"));
    expect(push).toHaveBeenCalledExactlyOnceWith(`/cartoes/${CARD}/fatura?mes=2027-01`);
  });

  it("does not go past the last month installments reach", async () => {
    renderNav("2028-12");
    await userEvent.click(screen.getByTestId("month-next"));
    expect(push).not.toHaveBeenCalled();
  });
});
