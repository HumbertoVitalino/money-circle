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

  it("moves on with Enter", async () => {
    const onEnter = vi.fn();
    render(<Harness onEnter={onEnter} />);
    await userEvent.type(screen.getByTestId("amount-input"), "5{Enter}");
    expect(onEnter).toHaveBeenCalledTimes(1);
  });
});
