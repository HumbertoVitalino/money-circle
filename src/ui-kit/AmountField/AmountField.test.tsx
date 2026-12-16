// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { AmountField } from "./AmountField";

function Harness({
  onCents,
  onEnter,
  initial = "",
}: {
  onCents?: (cents: number) => void;
  onEnter?: () => void;
  initial?: string;
}) {
  const [text, setText] = useState(initial);
  return (
    <AmountField
      value={text}
      onValueChange={(next, cents) => {
        setText(next);
        onCents?.(cents);
      }}
      onEnter={onEnter}
    />
  );
}

describe("AmountField (BR4.2, AC2.1.3)", () => {
  it("is labelled for screen readers and opens the keyboard of digits only (intent 261215, FR5.1)", () => {
    render(<Harness />);
    const input = screen.getByLabelText("Valor em reais");
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveAttribute("placeholder", "0,00");
  });

  it("typing 1, 2, 5 and 0 shows 12,50 and gives 1250 cents (intent 261215, FR5.2)", async () => {
    const onCents = vi.fn();
    render(<Harness onCents={onCents} />);
    const input = screen.getByTestId("amount-input");
    await userEvent.type(input, "1");
    expect(input).toHaveValue("0,01");
    await userEvent.type(input, "2");
    expect(input).toHaveValue("0,12");
    await userEvent.type(input, "5");
    expect(input).toHaveValue("1,25");
    await userEvent.type(input, "0");
    expect(input).toHaveValue("12,50");
    expect(onCents).toHaveBeenLastCalledWith(1250);
  });

  it("removing takes the last digit away: 12,50 becomes 1,25, then empty (FR5.2, FR5.4)", async () => {
    const onCents = vi.fn();
    render(<Harness onCents={onCents} />);
    const input = screen.getByTestId("amount-input");
    await userEvent.type(input, "1250{Backspace}");
    expect(input).toHaveValue("1,25");
    expect(onCents).toHaveBeenLastCalledWith(125);
    await userEvent.type(input, "{Backspace}{Backspace}{Backspace}");
    expect(input).toHaveValue("");
    expect(onCents).toHaveBeenLastCalledWith(0);
  });

  it("a pasted 12,50 is 12,50, and thousands are grouped (FR5.3, FR5.6)", async () => {
    const onCents = vi.fn();
    render(<Harness onCents={onCents} />);
    const input = screen.getByTestId("amount-input");
    await userEvent.click(input);
    await userEvent.paste("12,50");
    expect(input).toHaveValue("12,50");
    expect(onCents).toHaveBeenLastCalledWith(1250);
    await userEvent.clear(input);
    await userEvent.type(input, "123450");
    expect(input).toHaveValue("1.234,50");
    expect(onCents).toHaveBeenLastCalledWith(123450);
  });

  it("ignores letters and digits past R$ 9.999.999,99 (FR5.3)", async () => {
    render(<Harness />);
    const input = screen.getByTestId("amount-input");
    await userEvent.type(input, "a1b2");
    expect(input).toHaveValue("0,12");
    await userEvent.clear(input);
    await userEvent.type(input, "9999999999");
    expect(input).toHaveValue("9.999.999,99");
  });

  it("a value filled in takes a digit on its right, with the caret at the end (FR5.5, FR5.7)", async () => {
    const onCents = vi.fn();
    render(<Harness initial="12,50" onCents={onCents} />);
    const input = screen.getByTestId<HTMLInputElement>("amount-input");
    // A tap in the middle of the number still leaves the caret at its end.
    await userEvent.pointer({ target: input, offset: 1, keys: "[MouseLeft]" });
    expect(input.selectionStart).toBe(input.value.length);
    await userEvent.keyboard("3");
    expect(input).toHaveValue("125,03");
    expect(onCents).toHaveBeenLastCalledWith(12503);
    expect(input.selectionStart).toBe(input.value.length);
  });

  it("a value selected whole when the field takes the focus is replaced by what is typed (FR5.5)", async () => {
    const onCents = vi.fn();
    render(<Harness initial="2.000,00" onCents={onCents} />);
    const input = screen.getByTestId<HTMLInputElement>("amount-input");
    // As Tab, or a script that selects the text and then focuses the field.
    input.setSelectionRange(0, input.value.length);
    input.focus();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, input.value.length]);
    await userEvent.keyboard("210000");
    expect(input).toHaveValue("2.100,00");
    expect(onCents).toHaveBeenLastCalledWith(210000);
  });

  it("keeps 'amount' and 'Valor em reais' by default (intent 261209, FR4.4)", () => {
    render(<Harness />);
    expect(screen.getByRole("textbox", { name: "Valor em reais" })).toHaveAttribute("id", "amount");
  });

  it("takes its own id and accessible label, so two fields never repeat them (FR4.4)", () => {
    render(
      <>
        <AmountField value="" onValueChange={vi.fn()} />
        <AmountField
          id="installment-amount"
          label="Valor da parcela em reais"
          value="100,00"
          onValueChange={vi.fn()}
        />
      </>,
    );
    const installment = screen.getByRole("textbox", { name: "Valor da parcela em reais" });
    expect(installment).toHaveAttribute("id", "installment-amount");
    expect(installment).toHaveValue("100,00");
    expect(screen.getAllByRole("textbox").map((input) => input.id)).toEqual([
      "amount",
      "installment-amount",
    ]);
  });

  it("is a field of the Aconchego identity: 14 px corners, 1.5 px border, 2 px focus (U3)", () => {
    render(<Harness />);
    expect(screen.getByTestId("amount-field")).toHaveClass(
      "rounded-field",
      "border-[1.5px]",
      "border-input",
      "focus-within:ring-2",
      "focus-within:ring-foreground",
    );
    // The amount stays large, with digits of the same width (FR2.2).
    expect(screen.getByTestId("amount-input")).toHaveClass("tabular-nums");
  });

  it("marks the box when the amount is invalid", () => {
    render(<AmountField value="0" onValueChange={vi.fn()} invalid />);
    expect(screen.getByTestId("amount-field")).toHaveClass("border-destructive");
    expect(screen.getByTestId("amount-input")).toHaveAttribute("aria-invalid", "true");
  });

  it("moves on with Enter", async () => {
    const onEnter = vi.fn();
    render(<Harness onEnter={onEnter} />);
    await userEvent.type(screen.getByTestId("amount-input"), "5{Enter}");
    expect(onEnter).toHaveBeenCalledTimes(1);
  });
});
