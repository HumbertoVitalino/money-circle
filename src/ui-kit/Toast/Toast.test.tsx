// @vitest-environment jsdom
// Work 261209-usability-quick-wins (FR1.2, NFR1): the toast with a link and an action.
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Toast } from "./Toast";

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const HREF = "/cartoes/00000000-0000-4000-8000-0000000000cc/fatura?mes=2027-01";

describe("Toast", () => {
  afterEach(() => vi.useRealTimers());

  it("shows the link with its address before the action, as a polite status (FR1.2)", async () => {
    const onClick = vi.fn();
    render(
      <Toast
        message="3 parcelas a partir da fatura de jan/2027."
        onDismiss={vi.fn()}
        link={{ label: "Ver fatura", href: HREF, testId: "toast-invoice" }}
        action={{ label: "Desfazer", onClick, testId: "toast-undo" }}
      />,
    );
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(screen.getByTestId("toast")).toHaveTextContent(
      "3 parcelas a partir da fatura de jan/2027.",
    );
    const link = screen.getByRole("link", { name: "Ver fatura" });
    expect(link).toHaveAttribute("href", HREF);
    const undo = screen.getByRole("button", { name: "Desfazer" });
    // The link comes before the action, in the reading and focus order.
    expect(link.compareDocumentPosition(undo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // NFR1: touch targets of at least 44 × 44 px.
    for (const control of [link, undo]) expect(control).toHaveClass("min-h-11", "min-w-11");
    await userEvent.click(undo);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("without a link shows only the action", () => {
    render(
      <Toast
        message="Gasto registrado."
        onDismiss={vi.fn()}
        action={{ label: "Desfazer", onClick: vi.fn(), testId: "toast-undo" }}
      />,
    );
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByTestId("toast-undo")).toBeInTheDocument();
  });

  it("closes on its own after the duration and shows nothing without a message", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    const { rerender } = render(
      <Toast message="Gasto registrado." onDismiss={onDismiss} durationMs={8_000} />,
    );
    act(() => vi.advanceTimersByTime(7_999));
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    rerender(<Toast message={null} onDismiss={onDismiss} />);
    expect(screen.queryByTestId("toast")).not.toBeInTheDocument();
  });
});
