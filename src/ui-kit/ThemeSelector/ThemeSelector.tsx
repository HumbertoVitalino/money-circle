"use client";

// ThemeSelector (F7.2; BR21.15, NFR8.7): a labelled radio group with Automático, Claro and
// Escuro. The choice applies at once on <html> and is kept in this device's cookie by the server.
import { RadioGroup } from "radix-ui";
import { useId, useState, useTransition } from "react";
import { type Theme, THEME_LABELS, THEMES, themeClassName } from "@/account/domain/theme";

export interface ThemeSelectorProps {
  value: Theme;
  /** Resolves true when the server kept the choice. */
  onChange: (theme: Theme) => Promise<boolean>;
  testId?: string;
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  const name = themeClassName(theme);
  if (name) root.classList.add(name);
}

export function ThemeSelector({ value, onChange, testId = "theme-selector" }: ThemeSelectorProps) {
  const labelId = useId();
  const [current, setCurrent] = useState<Theme>(value);
  const [, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2" data-testid={testId}>
      <span id={labelId} className="text-[15px] font-medium">
        Tema
      </span>
      <RadioGroup.Root
        aria-labelledby={labelId}
        value={current}
        onValueChange={(next) => {
          const theme = next as Theme;
          const previous = current;
          setCurrent(theme);
          applyTheme(theme);
          startTransition(async () => {
            if (!(await onChange(theme))) {
              setCurrent(previous);
              applyTheme(previous);
            }
          });
        }}
        className="flex gap-2"
      >
        {THEMES.map((theme) => {
          const id = `${labelId}-${theme}`;
          return (
            <div key={theme} className="flex items-center gap-2">
              <RadioGroup.Item
                id={id}
                value={theme}
                className="flex size-5 items-center justify-center rounded-full border border-input bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                data-testid={`${testId}-${theme}`}
              >
                <RadioGroup.Indicator className="size-2.5 rounded-full bg-primary" />
              </RadioGroup.Item>
              <label htmlFor={id} className="pr-3 text-[15px]">
                {THEME_LABELS[theme]}
              </label>
            </div>
          );
        })}
      </RadioGroup.Root>
    </div>
  );
}
