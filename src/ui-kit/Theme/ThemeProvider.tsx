"use client";

// The theme of this device, one choice for the whole page (intent 261214, FR4.1 to FR4.6, NFR9).
// The root layout reads it from the cookie on the server, so the first paint is already right, and
// the button at the top of the screens (ThemeToggle) and "Tema" in Perfil (ThemeSelector) show and
// change the same value. A choice is seen at once (the class on <html> and the colour of the
// browser bar) and kept by the server; when the server does not keep it, the previous theme comes
// back with a notice. The answer of an older tap never undoes a newer one.
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { type Theme, themeClassName } from "@/account/domain/theme";
import { THEME_BAR_COLORS } from "@/ui-kit/brand/brand-colors";

/** The theme on the screen. */
export type ShownTheme = "light" | "dark";

export interface ThemeChoice {
  /** What the person chose on this device: "automatic" follows the device. */
  theme: Theme;
  /** Null only before the page runs in the browser, under "Automático". */
  shown: ShownTheme | null;
  choose: (theme: Theme) => void;
  /** The same choice as a form, for a page without JavaScript. */
  formAction: (form: FormData) => Promise<void>;
}

export interface ThemeProviderProps {
  /** The value of the `theme` cookie of this request. */
  initial: Theme;
  /** Keeps the choice in the cookie; `ok: false` when it could not. */
  save: (input: { theme: string }) => Promise<{ ok: boolean }>;
  formAction: (form: FormData) => Promise<void>;
  children: ReactNode;
}

export const THEME_SAVE_FAILED = "Não foi possível guardar o tema. Tente de novo.";
const NOTICE_MS = 8_000;
const DARK_DEVICE = "(prefers-color-scheme: dark)";

/**
 * What the provider shares: never the theme of the device. The server cannot know it, so it is read
 * only after hydration, and a value that changed then would reach every screen still arriving in
 * the stream (the loading.tsx boundaries): React would give up the server HTML of those screens
 * and draw them again, while the copy the server streamed stays hidden in the page until React
 * reveals it, so for an instant a screen would be there twice. Each reader of the choice reads
 * the device on its own (useThemeChoice), so only that reader draws again.
 */
type ThemeSettings = Omit<ThemeChoice, "shown">;

const ThemeContext = createContext<ThemeSettings | null>(null);

/** The choice of this device, or null out of the provider (a component tested by itself). */
export function useThemeChoice(): ThemeChoice | null {
  const settings = useContext(ThemeContext);
  const device = useDeviceTheme();
  if (!settings) return null;
  return { ...settings, shown: settings.theme === "automatic" ? device : settings.theme };
}

function deviceQuery(): MediaQueryList | null {
  return typeof window.matchMedia === "function" ? window.matchMedia(DARK_DEVICE) : null;
}

function subscribeToDevice(onChange: () => void) {
  const query = deviceQuery();
  query?.addEventListener("change", onChange);
  return () => query?.removeEventListener("change", onChange);
}

const isDeviceDark = () => deviceQuery()?.matches ?? false;

/** The theme of the device, null on the server and while the page hydrates. */
function useDeviceTheme(): ShownTheme | null {
  const dark = useSyncExternalStore<boolean | null>(subscribeToDevice, isDeviceDark, () => null);
  return dark === null ? null : dark ? "dark" : "light";
}

/** Puts the theme on the page: the class on <html> and the colour of the browser bar. */
function applyTheme(theme: Theme, shown: ShownTheme) {
  const chosen = themeClassName(theme);
  const { classList } = document.documentElement;
  for (const name of ["light", "dark"]) classList.toggle(name, name === chosen);
  for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
    // Under "Automático" a tag with its own `media` keeps the colour of that device preference.
    const media = chosen ? null : meta.getAttribute("media");
    const color = THEME_BAR_COLORS[media ? (media.includes("dark") ? "dark" : "light") : shown];
    if (meta.content !== color) meta.content = color;
  }
}

export function ThemeProvider({ initial, save, formAction, children }: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(initial);
  const [failed, setFailed] = useState(false);
  // Read here only to put the theme on the page; it is not part of the value shared below.
  const device = useDeviceTheme();
  const kept = useRef({ tap: 0, theme: initial });
  const taps = useRef({ last: 0, waiting: 0, lastFailed: false });

  const shown = theme === "automatic" ? device : theme;

  // After every render, not only when the choice changes: the answer of the server brings <html>
  // again with the class of the choice it kept, which may be older than the last tap.
  useLayoutEffect(() => {
    if (shown) applyTheme(theme, shown);
  });

  useEffect(() => {
    if (!failed) return;
    const timer = setTimeout(() => setFailed(false), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [failed]);

  const choose = useCallback(
    (next: Theme) => {
      const tap = (taps.current.last += 1);
      taps.current.waiting += 1;
      setTheme(next);
      setFailed(false);
      const settle = (ok: boolean) => {
        const state = taps.current;
        state.waiting -= 1;
        if (ok && tap > kept.current.tap) kept.current = { tap, theme: next };
        if (tap === state.last) state.lastFailed = !ok;
        if (state.waiting === 0 && state.lastFailed) {
          state.lastFailed = false;
          setTheme(kept.current.theme);
          setFailed(true);
        }
      };
      save({ theme: next }).then(
        (result) => settle(result.ok),
        () => settle(false),
      );
    },
    [save],
  );

  const value = useMemo<ThemeSettings>(
    () => ({ theme, choose, formAction }),
    [theme, choose, formAction],
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
      {failed ? (
        <p
          role="alert"
          data-testid="theme-error"
          className="fixed inset-x-6 bottom-[calc(6rem+var(--bottom-nav-offset,0px))] z-50 mx-auto w-fit rounded-field bg-foreground px-4 py-3 text-sm font-medium text-background"
        >
          {THEME_SAVE_FAILED}
        </p>
      ) : null}
    </ThemeContext.Provider>
  );
}
