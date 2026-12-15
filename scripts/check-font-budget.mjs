#!/usr/bin/env node
// Intent 261214 (NFR3): the fonts that every page preloads stay within 120 KB. `next/font` writes
// the files in .next/static/media and marks the preloaded ones with ".p." in the name; this script
// sums those of the last `next build` and fails above the budget. It also fails without a build or
// without any preloaded font, so a change of the naming never passes in silence.
//   node scripts/check-font-budget.mjs [--dir <folder with the fonts>]
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const BUDGET_BYTES = 120 * 1024;
const PRELOADED = /\.p\.[^/\\]*\.(woff2?|ttf|otf)$/i;

/** The preloaded fonts of a build folder: name and size of each one, and their sum. */
export function preloadedFonts(dir) {
  if (!existsSync(dir)) {
    throw new Error(`Não achei o build em ${dir}. Rode "npm run build" antes.`);
  }
  const fonts = readdirSync(dir)
    .filter((name) => PRELOADED.test(name))
    .map((name) => ({ name, bytes: statSync(join(dir, name)).size }));
  if (fonts.length === 0) {
    throw new Error(`Nenhuma fonte pré-carregada em ${dir}: o padrão do nome mudou?`);
  }
  return { fonts, totalBytes: fonts.reduce((sum, font) => sum + font.bytes, 0) };
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

/** Prints the sum and answers the exit code: 0 within the budget, 1 above it or without a build. */
export function main(args = [], log = console) {
  const at = args.indexOf("--dir");
  const dir = at >= 0 ? args[at + 1] : join(process.cwd(), ".next", "static", "media");
  try {
    const { fonts, totalBytes } = preloadedFonts(dir);
    for (const font of fonts) log.log(`  ${kb(font.bytes).padStart(9)}  ${font.name}`);
    log.log(`Fontes pré-carregadas: ${kb(totalBytes)} de ${kb(BUDGET_BYTES)}.`);
    if (totalBytes > BUDGET_BYTES) {
      log.error(`Acima do limite em ${kb(totalBytes - BUDGET_BYTES)}.`);
      return 1;
    }
    return 0;
  } catch (error) {
    log.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exit(main(process.argv.slice(2)));
}
