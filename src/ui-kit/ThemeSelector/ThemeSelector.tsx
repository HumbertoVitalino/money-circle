"use client";

// ThemeSelector (F7.2; BR21.15, NFR8.7): a labelled radio group with Automático, Claro and
// Escuro. Intent 261214 (FR4.4): it shows and changes the one choice of the page (ThemeProvider),
// the same of the button at the top of the screens; the choice applies at once on <html> and is
// kept in this device's cookie by the server.
import { RadioGroup } from "radix-ui";
import { useId } from "react";
import { parseTheme, THEME_LABELS, THEMES } from "@/account/domain/theme";
import { useThemeChoice } from "@/ui-kit/Theme/ThemeProvider";

export function ThemeSelector({ testId = "theme-selector" }: { testId?: string }) {
  const labelId = useId();
  const choice = useThemeChoice();
  if (!choice) return null;

  return (
    <div className="flex flex-col gap-2" data-testid={testId}>
      <span id={labelId} className="text-[15px] font-medium">
        Tema
      </span>
      <RadioGroup.Root
        aria-labelledby={labelId}
        value={choice.theme}
        onValueChange={(next) => choice.choose(parseTheme(next))}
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
