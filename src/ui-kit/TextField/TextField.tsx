// Labelled text field with the error tied to the field (WCAG 2.1 AA, NFR8.1). Validation is
// shown when leaving the field, never at each key (interaction-spec). Intent 261214, U3
// (design-system-mapping.md): 14 px corners, a 1.5 px border that identifies the field (`--input`,
// 3:1) and a 2 px focus in the colour of the text.
import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** The box of a field, also for the native `select` and date inputs of the screens (U4). */
export const FIELD_CONTROL =
  "h-11 rounded-field border-[1.5px] border-input bg-card px-4 type-body text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-foreground";

export interface TextFieldProps extends Omit<ComponentProps<"input">, "id"> {
  label: string;
  error?: string;
  hint?: string;
}

export function TextField({ label, error, hint, className, ...input }: TextFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="type-label text-foreground">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(FIELD_CONTROL, error && "border-destructive")}
        {...input}
      />
      {hint && !error ? (
        <p id={hintId} className="type-caption text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="type-label text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
