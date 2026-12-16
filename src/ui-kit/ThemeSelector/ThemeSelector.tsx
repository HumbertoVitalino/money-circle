"use client";

// ThemeSelector (F7.2; BR21.15, NFR8.7): a labelled radio group with Automático, Claro and
// Escuro. Intent 261214 (FR4.4): it shows and changes the one choice of the page (ThemeProvider),
// the same of the button at the top of the screens; the choice applies at once on <html> and is
// kept in this device's cookie by the server. U4 (mockups.md "Perfil e tema", decision 7): one pill
// in three parts, 44 px tall; the chosen part has the colour of the card and an outline in the
// colour of the text, so it never depends on colour alone. It is still a radio group: one Tab stop,
// and the arrows choose.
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
      <span id={labelId} className="type-body">
        Tema
      </span>
      <RadioGroup.Root
        aria-labelledby={labelId}
        value={choice.theme}
        onValueChange={(next) => choice.choose(parseTheme(next))}
        className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1"
      >
        {THEMES.map((theme) => (
          <RadioGroup.Item
            key={theme}
            value={theme}
            data-testid={`${testId}-${theme}`}
            className="min-h-11 rounded-full border-[1.5px] border-transparent px-1 type-label text-foreground data-[state=checked]:border-foreground data-[state=checked]:bg-card"
          >
            {THEME_LABELS[theme]}
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </div>
  );
}
