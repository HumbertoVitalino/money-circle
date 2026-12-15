// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { AmountField } from "./AmountField";

function Harness({
  onCents,
  onEnter,
}: {
  onCents?: (cents: number) => void;
  onEnter?: () => void;
}) {
  const [text, setText] = useState("");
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
  it("is labelled for screen readers and opens the numeric keyboard", () => {
    render(<Harness />);
    const input = screen.getByLabelText("Valor em reais");
    expect(input).toHaveAttribute("inputmode", "decimal");
    expect(input).toHaveAttribute("placeholder", "0,00");
  });

  it("never shows a third decimal: 12,345 becomes 12,34", async () => {
    const onCents = vi.fn();
    render(<Harness onCents={onCents} />);
    const input = screen.getByTestId("amount-input");
    await userEvent.type(input, "12,345");
    expect(input).toHaveValue("12,34");
    expect(onCents).toHaveBeenLastCalledWith(1234);
  });

  it("reads 50 as R$ 50,00 and groups thousands", async () => {
    const onCents = vi.fn();
    render(<Harness onCents={onCents} />);
    const input = screen.getByTestId("amount-input");
    await userEvent.type(input, "50");
    expect(onCents).toHaveBeenLastCalledWith(5000);
    await userEvent.clear(input);
    await userEvent.type(input, "1234,5");
    expect(input).toHaveValue("1.234,5");
    expect(onCents).toHaveBeenLastCalledWith(123450);
  });

  it("ignores letters", async () => {
    render(<Harness />);
    const input = screen.getByTestId("amount-input");
    await userEvent.type(input, "a1b2");
    expect(input).toHaveValue("12");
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
