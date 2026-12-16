"use client";

// DateField (intent 261215; FR3.1 to FR3.4, FR4.1 to FR4.4, NFR2): the one date field of the app,
// in place of the six native date inputs of the screens. A labelled group ("Quando" by default,
// FR4.2 keeps the label of each place) with:
// - the shortcuts "Hoje" and "Ontem", each one only when its date fits the limits of the field
//   (FR4.3); one tap picks the date and the chosen one is marked (`aria-pressed`), with a touch
//   target of at least 44 x 44 px (NFR2);
// - "Outra data", which is the phone's own `<input type="date">` laid transparent over the button,
//   so a tap opens the phone's calendar; on a computer the click opens it with `showPicker()` where
//   the browser has it. A date picked there marks no shortcut (FR3.3);
// - the chosen date written beside them ("seg., 14 de dez.").
// Clearing the date in the calendar keeps the date chosen before: the field is never empty (FR3.3).
// What is saved does not change: an ISO civil date, `yyyy-mm-dd` (FR4.4). The native input keeps
// the data-testid of each place, so the tests of the screens still find it.
import { type FocusEvent, useId } from "react";
import { cn } from "@/lib/utils";
import { isIsoDate, longDateLabel, shortcutsFor } from "./date-shortcuts";

export interface DateFieldProps {
  /** The chosen date, `yyyy-mm-dd`. */
  value: string;
  onChange: (date: string) => void;
  /** Today, `yyyy-mm-dd`, in São Paulo: the date of "Hoje". */
  today: string;
  /** The first date the field takes. */
  min?: string;
  /** The last date the field takes. */
  max?: string;
  /** The name of the group: "Quando" by default (FR4.2). */
  label?: string;
  /** The data-testid of the native date input. */
  testId?: string;
  /** The error tied to the field, shown below it. */
  error?: string;
  onBlur?: (event: FocusEvent<HTMLInputElement>) => void;
  disabled?: boolean;
  className?: string;
}

const PILL =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border-[1.5px] px-4 type-label motion-press";
const PILL_OFF = "border-input bg-card text-foreground hover:bg-muted";
// Never apricot: that colour is kept for the main action of each screen (intent 261214, FR6.2).
const PILL_ON = "border-foreground bg-foreground text-background";

/** On a computer the click on the date opens the calendar; a phone opens it by itself. */
function openPicker(input: HTMLInputElement) {
  if (typeof input.showPicker !== "function") return;
  if (!window.matchMedia?.("(pointer: fine)").matches) return;
  try {
    input.showPicker();
  } catch {
    // Some browsers refuse it (no user gesture, an inner frame): the field still takes typing.
  }
}

export function DateField({
  value,
  onChange,
  today,
  min,
  max,
  label = "Quando",
  testId = "date-field-input",
  error,
  onBlur,
  disabled = false,
  className,
}: DateFieldProps) {
  const labelId = useId();
  const errorId = useId();
  const shortcuts = shortcutsFor(today, min, max);
  const picked = shortcuts.find((shortcut) => shortcut.value === value);
  const written = isIsoDate(value) ? longDateLabel(value, today) : "";

  return (
    <div
      role="group"
      aria-labelledby={labelId}
      data-testid={`${testId}-field`}
      className={cn("flex flex-col gap-1.5", className)}
    >
      <span id={labelId} className="type-label text-foreground">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-2">
        {shortcuts.map((shortcut) => {
          const pressed = picked?.value === shortcut.value;
          return (
            <button
              key={shortcut.label}
              type="button"
              aria-pressed={pressed}
              disabled={disabled}
              data-testid={`${testId}-${shortcut.label === "Hoje" ? "today" : "yesterday"}`}
              onClick={() => onChange(shortcut.value)}
              className={cn(PILL, pressed ? PILL_ON : PILL_OFF, "disabled:opacity-60")}
            >
              {shortcut.label}
            </button>
          );
        })}
        <span
          className={cn(
            PILL,
            "relative focus-within:ring-2 focus-within:ring-foreground",
            picked === undefined ? PILL_ON : PILL_OFF,
            disabled && "opacity-60",
          )}
        >
          <span aria-hidden="true">Outra data</span>
          <input
            type="date"
            aria-label="Outra data"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            value={value}
            min={min}
            max={max}
            required
            disabled={disabled}
            data-testid={testId}
            onClick={(event) => openPicker(event.currentTarget)}
            onChange={(event) => {
              // A cleared date keeps the one chosen before (FR3.3).
              if (event.target.value) onChange(event.target.value);
            }}
            onBlur={onBlur}
            className="absolute inset-0 size-full cursor-pointer appearance-none rounded-full opacity-0"
          />
        </span>
        <span data-testid={`${testId}-label`} className="type-label text-foreground">
          {written}
        </span>
      </div>
      {error ? (
        <p id={errorId} className="type-label text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
