"use client";

// "Dividida / Individual" (U6, BR20.7, FR8.4): the section U6 adds through contract 8 to "Mais
// opções" of the quick record (T4) and to the edit screen (T6), only for an expense of a shared
// organizer with 2 or more active members (BR20.1). "Dividida" comes checked and asks for no tap,
// so the minimal path keeps its three actions (NFR2.5). Two labelled radio buttons, reachable and
// changed with the keyboard alone (NFR8.6).
import { useId } from "react";

export type SplitMode = "split" | "individual";

/** What the section reads from the form's `ctx` (typed by U6, the owner of the section). */
export interface SplitFormContext {
  kind: "expense" | "income";
  splitMode: SplitMode;
  setSplitMode: (mode: SplitMode) => void;
}

export function isSplitFormContext(value: unknown): value is SplitFormContext {
  return (
    typeof value === "object" &&
    value !== null &&
    "setSplitMode" in value &&
    typeof (value as { setSplitMode: unknown }).setSplitMode === "function" &&
    "splitMode" in value &&
    "kind" in value
  );
}

const OPTIONS: readonly (readonly [SplitMode, string])[] = [
  ["individual", "Individual"],
  ["split", "Dividida"],
];

/** The two radio buttons, also used directly by the edit screen. */
export function SplitModeField({
  value,
  onChange,
  testId = "split-mode",
}: {
  value: SplitMode;
  onChange: (mode: SplitMode) => void;
  testId?: string;
}) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-1.5" data-testid={testId}>
      <legend className="text-[13px] leading-[18px] font-medium text-foreground">
        Divisão da despesa
      </legend>
      <div className="flex gap-6">
        {OPTIONS.map(([mode, label]) => (
          <label
            key={mode}
            className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px] text-foreground"
          >
            <input
              type="radio"
              name={name}
              value={mode}
              checked={value === mode}
              data-testid={`${testId}-${mode}`}
              onChange={() => onChange(mode)}
              className="size-5 accent-[var(--primary)]"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function SplitModeSection({ ctx }: { ctx: unknown }) {
  if (!isSplitFormContext(ctx) || ctx.kind !== "expense") return null;
  return <SplitModeField value={ctx.splitMode} onChange={ctx.setSplitMode} />;
}
