// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { DateField, type DateFieldProps } from "./DateField";

// Intent 261215 (FR3.1 to FR3.4, FR4.1 to FR4.3, NFR2): the one date field of the app.

const TODAY = "2026-12-16";

function Harness({
  initial = TODAY,
  onDate,
  ...props
}: Partial<DateFieldProps> & { initial?: string; onDate?: (date: string) => void }) {
  const [date, setDate] = useState(initial);
  return (
    <DateField
      today={TODAY}
      testId="record-date"
      {...props}
      value={date}
      onChange={(next) => {
        setDate(next);
        onDate?.(next);
      }}
    />
  );
}

describe("DateField (intent 261215, FR3, FR4)", () => {
  it("starts at the date it receives, with Hoje marked and the date written (FR3.1, FR3.2)", () => {
    render(<Harness />);
    expect(screen.getByRole("group", { name: "Quando" })).toBeInTheDocument();
    expect(screen.getByTestId("record-date")).toHaveValue(TODAY);
    expect(screen.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Ontem" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("record-date-label")).toHaveTextContent("qua., 16 de dez.");
  });

  it("Ontem picks the day before and stays marked (FR3.2)", async () => {
    const onDate = vi.fn();
    render(<Harness onDate={onDate} />);
    await userEvent.click(screen.getByRole("button", { name: "Ontem" }));
    expect(onDate).toHaveBeenLastCalledWith("2026-12-15");
    expect(screen.getByRole("button", { name: "Ontem" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Hoje" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("record-date-label")).toHaveTextContent("ter., 15 de dez.");
  });

  it("a date from the calendar changes the value and marks no shortcut (FR3.3)", () => {
    const onDate = vi.fn();
    render(<Harness onDate={onDate} />);
    fireEvent.change(screen.getByLabelText("Outra data"), { target: { value: "2026-12-10" } });
    expect(onDate).toHaveBeenLastCalledWith("2026-12-10");
    expect(screen.getByTestId("record-date")).toHaveValue("2026-12-10");
    for (const name of ["Hoje", "Ontem"]) {
      expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "false");
    }
    expect(screen.getByTestId("record-date-label")).toHaveTextContent("qui., 10 de dez.");
  });

  it("clearing the date in the calendar keeps the date chosen before (FR3.3)", () => {
    const onDate = vi.fn();
    render(<Harness initial="2026-12-10" onDate={onDate} />);
    fireEvent.change(screen.getByTestId("record-date"), { target: { value: "" } });
    expect(onDate).not.toHaveBeenCalled();
    expect(screen.getByTestId("record-date")).toHaveValue("2026-12-10");
  });

  it("hides a shortcut outside the limits and passes the limits to the calendar (FR3.4, FR4.3)", () => {
    const { unmount } = render(<Harness min={TODAY} max="2027-12-16" />);
    expect(screen.queryByRole("button", { name: "Ontem" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hoje" })).toBeInTheDocument();
    expect(screen.getByTestId("record-date")).toHaveAttribute("min", TODAY);
    expect(screen.getByTestId("record-date")).toHaveAttribute("max", "2027-12-16");
    unmount();
    render(<Harness initial="2026-12-01" max="2026-12-01" />);
    expect(screen.queryByRole("button", { name: "Hoje" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ontem" })).not.toBeInTheDocument();
  });

  it("shows its own label, an error tied to the field and touch targets of 44 px (FR4.2, NFR2)", () => {
    render(<Harness label="Data da compra" error="Escolha uma data entre 01/01/2000 e hoje" />);
    expect(screen.getByRole("group", { name: "Data da compra" })).toBeInTheDocument();
    const input = screen.getByTestId("record-date");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Escolha uma data entre 01/01/2000 e hoje");
    expect(screen.getByRole("button", { name: "Hoje" })).toHaveClass("min-h-11", "min-w-11");
  });

  it("writes the year of a date of another year", () => {
    render(<Harness initial="2025-12-14" />);
    expect(screen.getByTestId("record-date-label")).toHaveTextContent("dom., 14 de dez. de 2025");
  });

  it("opens the calendar with showPicker on a computer, never throwing", async () => {
    const showPicker = vi.fn(() => {
      throw new DOMException("no gesture", "NotAllowedError");
    });
    const matchMedia = vi.fn(() => ({ matches: true }) as MediaQueryList);
    vi.stubGlobal("matchMedia", matchMedia);
    render(<Harness />);
    const input = screen.getByTestId<HTMLInputElement>("record-date");
    input.showPicker = showPicker;
    await userEvent.click(input);
    expect(showPicker).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
