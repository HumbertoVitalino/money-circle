// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { expectScreenTitle } from "@/testing/screen-expectations";
import InvoiceError from "./error";

// Intent 261206, U5 (NFR3.42, NFR9.22, NFR13.2): the invoice fails alone, with [Tentar de novo]
// and only the opaque code.
describe("the error boundary of R12", () => {
  it("shows the opaque code, never the message, and retries", async () => {
    const retry = vi.fn();
    render(
      <InvoiceError
        error={Object.assign(new Error("total R$ 1.234,56 of Nubank"), { digest: "d-7" })}
        retry={retry}
      />,
    );
    expectScreenTitle("Fatura");
    const state = screen.getByTestId("invoice-error-state");
    expect(state).toHaveTextContent("Código: d-7");
    expect(state).not.toHaveTextContent("1.234,56");
    expect(state).not.toHaveTextContent("Nubank");
    await userEvent.click(screen.getByRole("button", { name: /Tentar de novo/ }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("shows no code when the error has none", () => {
    render(<InvoiceError error={new Error("x")} retry={vi.fn()} />);
    expect(screen.getByTestId("invoice-error-state")).not.toHaveTextContent("Código");
  });
});
