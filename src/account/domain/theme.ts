// Account domain: the theme of this device (ThemePreference, BR21.15). Automático (default)
// follows the device; Claro and Escuro fix it. It lives only in the `theme` cookie of the
// browser, never on the server, and is not personal data (security-design §9).
export const THEMES = ["automatic", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const DEFAULT_THEME: Theme = "automatic";
export const THEME_COOKIE = "theme";
/** One year: the choice holds for the next visits of this browser. */
export const THEME_COOKIE_MAX_AGE = 365 * 24 * 60 * 60;

export const THEME_LABELS: Record<Theme, string> = {
  automatic: "Automático",
  light: "Claro",
  dark: "Escuro",
};

export function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value);
}

/** Any missing or unknown value is Automático. */
export function parseTheme(value: unknown): Theme {
  return isTheme(value) ? value : DEFAULT_THEME;
}

/** The class on <html>: none for Automático, which follows prefers-color-scheme. */
export function themeClassName(theme: Theme): string | undefined {
  return theme === "automatic" ? undefined : theme;
}
