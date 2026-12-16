"use client";

// Amount field of the quick record (BR4.2, AC2.1.3): what is shown is what is stored. Intent
// 261209 (FR4.4): each field can have its own `id` and accessible `label` ("Valor da parcela em
// reais" when the value typed is the installment's), "amount" and "Valor em reais" by default.
// Intent 261214, U3 (design-system-mapping.md): a box with 14 px corners and the 1.5 px border of
// the fields, with a 2 px focus in the colour of the text; the amount stays large, in the reading
// font with digits of the same width (FR2.2).
// Intent 261215 (FR5.1 to FR5.8): the field works as in banking apps. It opens the keyboard of
// digits only (`inputMode="numeric"`), every digit enters from the right into the cents
// (`amountFromDigits`: 1, 2, 5 and 0 show 0,01, 0,12, 1,25 and 12,50), removing takes the last
// digit away, a pasted text enters by its digits, and the caret always stays at the end of the
// number. A value that comes filled in (`formatAmountInput` at the caller) changes the same way.
// The nine places that use the field get the rule without changing their code (FR5.8).
import {
  forwardRef,
  type KeyboardEvent,
  type SyntheticEvent,
  useCallback,
  useLayoutEffect,
  useRef,
} from "react";
import { cn } from "@/lib/utils";
import { amountFromDigits } from "@/shared-kernel/amount-input";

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

/** Puts the caret at the end of the number (FR5.7); a selection made on purpose is kept. */
function caretToEnd(input: HTMLInputElement) {
  const end = input.value.length;
  if (input.selectionStart !== input.selectionEnd) return;
  if (input.selectionStart === end) return;
  input.setSelectionRange(end, end);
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
  const inputRef = useRef<HTMLInputElement | null>(null);
  const setRefs = useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // After every change, the caret goes back to the end of the new text.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (input && document.activeElement === input) caretToEnd(input);
  }, [value]);

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter") {
      event.preventDefault();
      onEnter?.();
    }
  }

  function keepCaretAtEnd(event: SyntheticEvent<HTMLInputElement>) {
    caretToEnd(event.currentTarget);
  }

  // On focus the browser places its own selection only after the event (a tap puts the caret
  // where it was, Tab or a script that selected the text keeps all of it selected), so the caret
  // is moved in the next frame; a whole selection made that way is kept, and typing replaces it.
  function caretToEndAfterFocus(event: SyntheticEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    requestAnimationFrame(() => {
      if (document.activeElement === input) caretToEnd(input);
    });
  }

  return (
    <div
      data-testid="amount-field"
      className={cn(
        "flex items-baseline gap-2 rounded-field border-[1.5px] border-input bg-card px-4 py-2 focus-within:ring-2 focus-within:ring-foreground",
        invalid && "border-destructive",
        className,
      )}
    >
      <span aria-hidden="true" className="text-2xl font-semibold text-muted-foreground">
        R$
      </span>
      <input
        ref={setRefs}
        id={id}
        data-testid="amount-input"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        aria-label={label}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
        placeholder="0,00"
        value={value}
        onChange={(event) => {
          const { text, cents } = amountFromDigits(event.target.value);
          onValueChange(text, cents);
        }}
        onFocus={caretToEndAfterFocus}
        onSelect={keepCaretAtEnd}
        onKeyDown={handleKeyDown}
        className="w-full min-w-0 bg-transparent text-[44px] leading-[48px] font-semibold tracking-tight tabular-nums text-foreground outline-none placeholder:text-muted-foreground"
      />
    </div>
  );
});
