import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import { cookies } from "next/headers";
import { parseTheme, THEME_COOKIE, themeClassName } from "@/account/domain/theme";
import { cn } from "@/lib/utils";
import { ViewportFit } from "@/ui-kit/ViewportFit/ViewportFit";
import "./globals.css";

// Both fonts are downloaded at build time and served by the app itself:
// the browser never talks to a third-party font host (NFR7.3).
const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600"],
  display: "swap",
  variable: "--font-fraunces",
});

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Orçabeto",
  description: "Seu dinheiro, em ordem. Sozinho ou junto.",
};

// Intent 261209: the browser bar follows the "Grafite e coral" background of each theme (FR1.3),
// and the on-screen keyboard resizes the visible area, so the sheets fit above it (FR2.3).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f4f2" },
    { media: "(prefers-color-scheme: dark)", color: "#141416" },
  ],
};

/**
 * U7 (BR21.15): the theme of this device is read on the server from the `theme` cookie and put
 * on <html> before the first paint; "Automático" (or no cookie) follows the device.
 */
export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const theme = parseTheme((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang="pt-BR" className={cn(fraunces.variable, inter.variable, themeClassName(theme))}>
      <body className="bg-background text-foreground font-sans antialiased">
        <ViewportFit />
        {children}
      </body>
    </html>
  );
}
