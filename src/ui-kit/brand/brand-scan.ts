// Intent 261214 (FR1.3, FR1.4, FR3.2): the scans of the brand rules, shared by the tests that read
// the code (brand-rules.test.ts) and the ones that read the texts of a page (landing-content.test.ts).
// This file is part of src/ and is scanned too, so every forbidden name below is built from parts
// and never written whole.

/** FR1.3: a colour written by hand, or Tailwind's black and white with opacity. */
export const FIXED_COLOR =
  /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|(?<![a-z])rgba?\(|\b(?:bg|ring|text|border)-(?:black|white)(?:\/|\b)/i;

/** FR1.4: the names and the values of the previous palettes. */
const OLD_NAMES = new RegExp(
  [
    ["graph", "ite"],
    ["cor", "al"],
    ["emer", "ald"],
    ["esmer", "alda"],
    ["graf", "ite"],
    ["\\bgo", "ld\\b"],
    ["go", "ld-"],
    ["\\biv", "ory\\b"],
  ]
    .map((parts) => parts.join(""))
    .join("|"),
  "i",
);
const OLD_VALUES = [
  "26262a",
  "ff8a65",
  "f5f4f2",
  "c2492a",
  "a63e22",
  "fbe7e0",
  "1c1c1e",
  "141416",
  "1d1d20",
  "2c2c31",
  "3a221b",
  "ffb59d",
  "0f5a47",
  "4cc29a",
  "0b3d31",
];

export function hasOldIdentity(text: string): boolean {
  const lower = text.toLowerCase();
  return OLD_NAMES.test(text) || OLD_VALUES.some((value) => lower.includes(`#${value}`));
}

/** FR2.1: the previous pair of fonts, as whole words (one of the names starts many other words). */
export const OLD_FONTS = new RegExp(
  [
    ["\\bFraun", "ces\\b"],
    ["font-fraun", "ces"],
    ["\\bInt", "er\\b"],
    ["font-int", "er\\b"],
  ]
    .map((parts) => parts.join(""))
    .join("|"),
);

/** FR3.2: the name of the kitten, built from parts, so no file holds it. */
const CAT_NAME = ["oce", "ana"].join("");

export function hasCatName(text: string): boolean {
  return text.toLowerCase().includes(CAT_NAME);
}
