"use client";

// Amount field of the quick record (BR4.2, AC2.1.3): numeric keyboard, typed in reais with a
// comma for the cents, never more than two decimals. What is shown is what is stored. Intent
// 261209 (FR4.4): each field can have its own `id` and accessible `label` ("Valor da parcela em
// reais" when the value typed is the installment's), "amount" and "Valor em reais" by default.
import { forwardRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { normalizeAmountInput, parseAmountInput } from "@/shared-kernel/amount-input";

export interface AmountFieldProps {
  id?: string;
  /** The accessible name of the field. */
  label?: string;
  value: string;
  onValueChange: (text: string, cents: number) => void;
  onEnter?: () => void;
  describedBy?: string;
  invalid?: boolean;
  className?: string;
}

export const AmountField = forwardRef<HTMLInputElement, AmountFieldProps>(function AmountField(
  {
    id = "amount",
    label = "Valor em reais",
    value,
    onValueChange,
    onEnter,
    describedBy,
    invalid = false,
    className,
  },
  ref,
) {
  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      onEnter?.();
    }
  }

  return (
    <div className={cn("flex items-baseline gap-2 border-b-2 border-primary pb-1", className)}>
      <span aria-hidden="true" className="text-2xl font-semibold text-muted-foreground">
        R$
      </span>
      <input
        ref={ref}
        id={id}
        data-testid="amount-input"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        aria-label={label}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        placeholder="0,00"
        value={value}
        onChange={(event) => {
          const text = normalizeAmountInput(event.target.value);
          onValueChange(text, parseAmountInput(text));
        }}
        onKeyDown={handleKeyDown}
        className="w-full min-w-0 bg-transparent text-[44px] leading-[48px] font-semibold tracking-tight tabular-nums text-foreground outline-none placeholder:text-muted-foreground"
      />
    </div>
  );
});
