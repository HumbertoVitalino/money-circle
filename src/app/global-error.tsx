"use client";

// Erro geral (intent 261214, U3; FR8.2, FR13.1; mockups.md "Erro geral"): what shows when the root
// layout itself fails. It takes the place of the whole document, so it brings its own <html>, its
// own styles and the system font: the app's CSS, the theme cookie and the fonts may be what failed.
// The theme follows the device (`prefers-color-scheme`), with the colours of the brand file
// (src/ui-kit/brand/brand-colors.ts), never a colour written by hand. The face of the kitten, one
// sentence in the tone of the brand and "Tentar de novo", which asks Next to render the page again.
// Only the opaque code of the error (`digest`) is shown, never its message (NFR13.2).
import { BRAND_COLORS as C } from "@/ui-kit/brand/brand-colors";
import { BrandMascot } from "@/ui-kit/BrandMascot/BrandMascot";

export const GLOBAL_ERROR_TEXTS = {
  title: "Algo saiu do lugar.",
  text: "Não foi culpa sua. Tente de novo em instantes.",
  retry: "Tentar de novo",
} as const;

const SYSTEM_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/** The two palettes of this page: the semantic roles of src/ui-kit/tokens.css, from the brand file. */
export const GLOBAL_ERROR_PALETTES = {
  light: {
    background: C["cream-50"],
    foreground: C["ink-900"],
    muted: C["ink-600"],
    accent: C["apricot-500"],
    accentForeground: C["ink-900"],
  },
  dark: {
    background: C["night-950"],
    foreground: C["warmwhite-50"],
    muted: C["stone-400"],
    accent: C["apricot-400"],
    accentForeground: C["night-950"],
  },
} as const;

type Palette = (typeof GLOBAL_ERROR_PALETTES)[keyof typeof GLOBAL_ERROR_PALETTES];

function colours(palette: Palette): string {
  return [
    `--ge-background: ${palette.background};`,
    `--ge-foreground: ${palette.foreground};`,
    `--ge-muted: ${palette.muted};`,
    `--ge-accent: ${palette.accent};`,
    `--ge-accent-foreground: ${palette.accentForeground};`,
  ].join(" ");
}

/** The whole CSS of the page: both themes, the layout, the button and the blink of the kitten. */
export function globalErrorCss(): string {
  return `
:root { ${colours(GLOBAL_ERROR_PALETTES.light)} color-scheme: light; }
@media (prefers-color-scheme: dark) {
  :root { ${colours(GLOBAL_ERROR_PALETTES.dark)} color-scheme: dark; }
}
body { margin: 0; min-height: 100dvh; display: flex; align-items: center; justify-content: center;
  background: var(--ge-background); color: var(--ge-foreground); font-family: ${SYSTEM_FONT}; }
main { display: flex; flex-direction: column; align-items: center; gap: 12px; max-width: 360px;
  padding: 24px 18px; text-align: center; }
h1 { margin: 0; font-size: 1.75rem; line-height: 1.1; font-weight: 700; }
p { margin: 0; font-size: 1rem; line-height: 1.5; }
.ge-muted { color: var(--ge-muted); font-size: 0.8125rem; }
.ge-mascot { width: 120px; height: auto; margin-bottom: 8px; }
button { margin-top: 12px; min-height: 44px; padding: 0 24px; border: 0; border-radius: 999px;
  background: var(--ge-accent); color: var(--ge-accent-foreground); font: inherit; font-weight: 700;
  cursor: pointer; }
button:focus-visible { outline: 3px solid var(--ge-foreground); outline-offset: 2px; }
@media (prefers-reduced-motion: no-preference) {
  .mascot-blink { animation: ge-blink 5s infinite; transform-origin: center; transform-box: fill-box; }
}
@keyframes ge-blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(0.1); } }
`;
}

/** The opaque code Next gives the error on the server, when there is one. */
export function digestOf(error: unknown): string | undefined {
  return typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof error.digest === "string" &&
    error.digest.length > 0
    ? error.digest
    : undefined;
}

export function GlobalErrorContent({ digest, onRetry }: { digest?: string; onRetry: () => void }) {
  return (
    <main data-testid="global-error">
      <BrandMascot pose="face" className="ge-mascot" />
      <h1>{GLOBAL_ERROR_TEXTS.title}</h1>
      <p>{GLOBAL_ERROR_TEXTS.text}</p>
      {digest ? (
        <p className="ge-muted" data-testid="global-error-code">
          Código: {digest}
        </p>
      ) : null}
      <button type="button" onClick={onRetry} data-testid="global-error-retry">
        {GLOBAL_ERROR_TEXTS.retry}
      </button>
    </main>
  );
}

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pt-BR">
      <head>
        <title>Algo saiu do lugar · Orçabeto</title>
        <meta name="robots" content="noindex" />
        <style>{globalErrorCss()}</style>
      </head>
      <body>
        <GlobalErrorContent digest={digestOf(error)} onRetry={retry} />
      </body>
    </html>
  );
}
