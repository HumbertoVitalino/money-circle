import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Shantell_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { COOKIE_CONSENT_COOKIE, needsNotice } from "@/account/domain/cookie-consent";
import { parseTheme, THEME_COOKIE, themeClassName } from "@/account/domain/theme";
import { cn } from "@/lib/utils";
import { THEME_BAR_COLORS } from "@/ui-kit/brand/brand-colors";
import { CookieNotice } from "@/ui-kit/CookieNotice/CookieNotice";
import { ThemeProvider } from "@/ui-kit/Theme/ThemeProvider";
import { ViewportFit } from "@/ui-kit/ViewportFit/ViewportFit";
import { setThemeAction, setThemeFormAction } from "./(app)/perfil/account-actions";
import { siteOrigin } from "./_landing/root-destination";
import "./globals.css";

// Intent 261214 (FR2.1 to FR2.3): the hand-lettered titles and the reading font. Both are
// downloaded at build time and served by the app itself: the browser never talks to a third-party
// font host (NFR7.3). Variable fonts, Latin only; scripts/check-font-budget.mjs keeps the sum of
// the preloaded files under 120 KB (NFR3).
const shantell = Shantell_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-shantell",
});

const atkinson = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-atkinson",
});

// Intent 261211 (FR4.2, FR4.3): the absolute addresses of the share image and of the canonical
// links come from APP_ORIGIN of the environment, read per request (no new variable). The favicon
// is src/app/icon.svg and the share image src/app/opengraph-image.tsx.
export function generateMetadata(): Metadata {
  const origin = siteOrigin(process.env.APP_ORIGIN);
  return {
    ...(origin ? { metadataBase: origin } : {}),
    title: "Orçabeto",
    description: "Seu dinheiro, em ordem. Sozinho ou junto.",
  };
}

// Intent 261209: the browser bar follows the page background of each theme (FR1.3), and the
// on-screen keyboard resizes the visible area, so the sheets fit above it (FR2.3). Intent 261214
// (FR4.5): the bar follows the theme chosen on this device, and the device under "Automático".
export async function generateViewport(): Promise<Viewport> {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return {
    width: "device-width",
    initialScale: 1,
    interactiveWidget: "resizes-content",
    themeColor:
      theme === "automatic"
        ? [
            { media: "(prefers-color-scheme: light)", color: THEME_BAR_COLORS.light },
            { media: "(prefers-color-scheme: dark)", color: THEME_BAR_COLORS.dark },
          ]
        : THEME_BAR_COLORS[theme],
  };
}

/**
 * U7 (BR21.15): the theme of this device is read on the server from the `theme` cookie and put
 * on <html> before the first paint; "Automático" (or no cookie) follows the device.
 */
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const store = await cookies();
  const theme = parseTheme(store.get(THEME_COOKIE)?.value);
  // Intent 261211 (FR5.1, FR5.3): the cookie notice is mounted only while this browser has no
  // choice for the current version of the notice, so who accepted never sees it flash.
  const showCookieNotice = needsNotice(store.get(COOKIE_CONSENT_COOKIE)?.value);
  return (
    <html lang="pt-BR" className={cn(shantell.variable, atkinson.variable, themeClassName(theme))}>
      <body className="bg-background text-foreground font-sans antialiased">
        <ViewportFit />
        {/* Intent 261214 (FR4.4): one choice for the button of every screen and for Perfil. */}
        <ThemeProvider initial={theme} save={setThemeAction} formAction={setThemeFormAction}>
          {children}
          {showCookieNotice ? <CookieNotice /> : null}
        </ThemeProvider>
      </body>
    </html>
  );
}
