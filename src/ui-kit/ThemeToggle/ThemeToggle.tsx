"use client";

// ThemeToggle (intent 261214, FR4.1 to FR4.4, NFR7): the sun or the moon at the top of every screen.
// Its name is what a tap does ("Usar tema escuro"), never only an icon, and it stays the same
// element after the change, so the focus stays on it. Under "Automático" it shows the theme of the
// device and a tap fixes the other one. It is a form: without JavaScript the tap posts the choice
// to the server, which answers the page in the new theme. Out of the ThemeProvider there is no
// theme to change, and nothing is shown.
import { cn } from "@/lib/utils";
import { Icon } from "@/ui-kit/Icon/Icon";
import { type ShownTheme, type ThemeChoice, useThemeChoice } from "@/ui-kit/Theme/ThemeProvider";

const LABELS: Record<ShownTheme, string> = {
  dark: "Usar tema escuro",
  light: "Usar tema claro",
};

function ThemeButton({
  to,
  choose,
  className,
}: {
  to: ShownTheme;
  choose: ThemeChoice["choose"];
  className?: string;
}) {
  return (
    <button
      type="submit"
      name="theme"
      value={to}
      aria-label={LABELS[to]}
      data-testid={`theme-toggle-${to}`}
      onClick={(event) => {
        event.preventDefault();
        choose(to);
      }}
      className={cn(
        "inline-flex size-11 items-center justify-center rounded-full bg-card text-foreground hover:bg-muted",
        className,
      )}
    >
      <Icon name={to === "dark" ? "moon" : "sun"} />
    </button>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const choice = useThemeChoice();
  if (!choice) return null;
  const { shown, choose, formAction } = choice;
  return (
    <form action={formAction} data-testid="theme-toggle" className={cn("flex shrink-0", className)}>
      {shown ? (
        <ThemeButton to={shown === "dark" ? "light" : "dark"} choose={choose} />
      ) : (
        // Only the browser knows the theme of the device: until then the CSS shows the right one.
        <>
          <ThemeButton to="dark" choose={choose} className="dark:hidden" />
          <ThemeButton to="light" choose={choose} className="hidden dark:inline-flex" />
        </>
      )}
    </form>
  );
}
