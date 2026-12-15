// The brand colours for code that cannot read the CSS custom properties (intent 261214, FR1.4): the
// browser bar (`themeColor`), the share image, the app icons, the drawings of the kitten and the
// emails. The names and values of BRAND_COLORS are the primitives of src/ui-kit/tokens.css;
// brand-rules.test.ts fails when the two differ. Screens use the semantic tokens, never this file.
export const BRAND_COLORS = {
  "cream-50": "#fbf5ec",
  "paper-0": "#fffdf8",
  "sand-200": "#efe2cf",
  "ink-900": "#2b2320",
  "ink-600": "#6b5a50",
  "ink-400": "#8c7a6c",
  "apricot-500": "#db6b31",
  "apricot-700": "#a84a17",
  "sage-700": "#3d7050",
  "brick-700": "#b42318",
  "night-950": "#141414",
  "night-900": "#1e1e1e",
  "night-800": "#2a2a2a",
  "warmwhite-50": "#f5f2ee",
  "stone-400": "#a9a29c",
  "stone-600": "#7a746e",
  "apricot-400": "#f08a50",
  "apricot-300": "#f5a36f",
  "sage-300": "#8fc79e",
  "brick-300": "#f2867a",
  "ice-300": "#a9d0e8",
} as const;

/** FR4.5: the colour of the browser bar is the page background of each theme. */
export const THEME_BAR_COLORS = {
  light: BRAND_COLORS["cream-50"],
  dark: BRAND_COLORS["night-950"],
} as const;

/** The coat of the kitten of Orçabeto, the same in both themes (taken from her photo). */
export const MASCOT_COLORS = {
  line: BRAND_COLORS["ink-900"],
  coat: "#fff8ee",
  caramel: "#e7a064",
  muzzle: "#edae78",
  innerEar: "#f6cdb4",
  paw: "#fbe6d2",
  backStripe: "#f3d3b4",
  tailRing: "#c47e42",
  nose: "#e8a3a0",
  eye: BRAND_COLORS["ice-300"],
  eyeLight: "#ffffff",
  yarn: BRAND_COLORS["apricot-500"],
} as const;
