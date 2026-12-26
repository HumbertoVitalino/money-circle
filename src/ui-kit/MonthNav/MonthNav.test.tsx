// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MonthNav } from "./MonthNav";

// BR19.6, NFR8.5, interaction-spec "MonthNav": "<" without limit, ">" up to the current month.
describe("MonthNav", () => {
  it("names the month in a live region and goes back across the year with '<'", async () => {
    const onChange = vi.fn();
    render(<MonthNav month="2026-01" currentMonth="2026-11" onChange={onChange} />);
    const title = screen.getByTestId("month-title");
    expect(title).toHaveTextContent("Janeiro 2026");
    expect(title.querySelector("[aria-live='polite']")).not.toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Mês anterior" }));
    expect(onChange).toHaveBeenCalledWith("2025-12");
    await userEvent.click(screen.getByRole("button", { name: "Próximo mês" }));
    expect(onChange).toHaveBeenLastCalledWith("2026-02");
  });

  it("puts the month, hand-lettered, between the arrows (intent 261214, FR6.1)", () => {
    render(<MonthNav month="2026-10" currentMonth="2026-11" onChange={vi.fn()} />);
    const nav = screen.getByTestId("month-nav");
    expect([...nav.children].map((child) => child.getAttribute("data-testid"))).toEqual([
      "month-previous",
      "month-title",
      "month-next",
    ]);
    expect(screen.getByTestId("month-title")).toHaveClass("type-section");
    for (const arrow of screen.getAllByRole("button")) {
      // NFR7: touch targets of at least 44 × 44 px.
      expect(arrow).toHaveClass("size-11");
      expect(arrow.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    }
  });

  it("keeps '>' focusable but disabled in the current month, saying it is unavailable", async () => {
    const onChange = vi.fn();
    render(<MonthNav month="2026-11" currentMonth="2026-11" onChange={onChange} />);
    const next = screen.getByTestId("month-next");
    expect(next).toHaveAccessibleName("Próximo mês, indisponível");
    expect(next).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(next);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("goes on to future months up to lastMonth, then stops (intent 261209, FR3.1)", async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <MonthNav month="2026-11" currentMonth="2026-11" lastMonth="2027-02" onChange={onChange} />,
    );
    const next = screen.getByTestId("month-next");
    expect(next).toHaveAccessibleName("Próximo mês");
    expect(next).not.toHaveAttribute("aria-disabled");
    await userEvent.click(next);
    expect(onChange).toHaveBeenLastCalledWith("2026-12");

    rerender(
      <MonthNav month="2027-02" currentMonth="2026-11" lastMonth="2027-02" onChange={onChange} />,
    );
    expect(screen.getByTestId("month-next")).toHaveAccessibleName("Próximo mês, indisponível");
    expect(screen.getByTestId("month-next")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(screen.getByTestId("month-next"));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("marks a future month with 'Futuro', and never the current or a past one (FR3.7)", () => {
    const { rerender } = render(
      <MonthNav month="2026-12" currentMonth="2026-11" lastMonth="2027-02" onChange={vi.fn()} />,
    );
    expect(screen.getByTestId("month-future")).toHaveTextContent("Futuro");
    expect(screen.getByTestId("month-title")).toHaveTextContent("Dezembro 2026");
    rerender(
      <MonthNav month="2026-11" currentMonth="2026-11" lastMonth="2027-02" onChange={vi.fn()} />,
    );
    expect(screen.queryByTestId("month-future")).not.toBeInTheDocument();
    rerender(
      <MonthNav month="2026-10" currentMonth="2026-11" lastMonth="2027-02" onChange={vi.fn()} />,
    );
    expect(screen.queryByTestId("month-future")).not.toBeInTheDocument();
  });

  it("keeps the current-month limit without lastMonth or with one in the past (FR3.3)", () => {
    const { rerender } = render(
      <MonthNav month="2026-11" currentMonth="2026-11" lastMonth="2026-09" onChange={vi.fn()} />,
    );
    expect(screen.getByTestId("month-next")).toHaveAttribute("aria-disabled", "true");
    rerender(<MonthNav month="2026-11" currentMonth="2026-11" onChange={vi.fn()} />);
    expect(screen.getByTestId("month-next")).toHaveAttribute("aria-disabled", "true");
  });

  it("works with the keyboard only", async () => {
    const onChange = vi.fn();
    render(<MonthNav month="2026-10" currentMonth="2026-11" onChange={onChange} />);
    await userEvent.tab();
    expect(screen.getByTestId("month-previous")).toHaveFocus();
    await userEvent.tab();
    await userEvent.keyboard("{Enter}");
    expect(onChange).toHaveBeenCalledWith("2026-11");
  });
});
