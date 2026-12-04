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

  it("keeps '>' focusable but disabled in the current month, saying it is unavailable", async () => {
    const onChange = vi.fn();
    render(<MonthNav month="2026-11" currentMonth="2026-11" onChange={onChange} />);
    const next = screen.getByTestId("month-next");
    expect(next).toHaveAccessibleName("Próximo mês, indisponível");
    expect(next).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(next);
    expect(onChange).not.toHaveBeenCalled();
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
