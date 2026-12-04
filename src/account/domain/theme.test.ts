import { describe, expect, it } from "vitest";
import { DEFAULT_THEME, isTheme, parseTheme, THEME_LABELS, themeClassName, THEMES } from "./theme";

describe("theme of the device (BR21.15)", () => {
  it("offers Automático, Claro and Escuro, Automático by default", () => {
    expect(THEMES).toEqual(["automatic", "light", "dark"]);
    expect(THEMES.map((t) => THEME_LABELS[t])).toEqual(["Automático", "Claro", "Escuro"]);
    expect(DEFAULT_THEME).toBe("automatic");
  });

  it("reads a missing or unknown cookie as Automático", () => {
    for (const value of [undefined, null, "", "sepia", "DARK", 1]) {
      expect(parseTheme(value)).toBe("automatic");
      expect(isTheme(value)).toBe(false);
    }
    expect(parseTheme("dark")).toBe("dark");
  });

  it("puts a class on <html> only for a fixed theme", () => {
    expect(themeClassName("automatic")).toBeUndefined();
    expect(themeClassName("light")).toBe("light");
    expect(themeClassName("dark")).toBe("dark");
  });
});
