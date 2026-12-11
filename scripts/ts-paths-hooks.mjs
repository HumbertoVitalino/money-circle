// Module resolution hooks for the operation scripts written in TypeScript (U7, `ops:redelete`):
// Node runs the server code itself, with its own TypeScript support, and these hooks only resolve
// what the bundler resolves in the app: the "@/..." alias of tsconfig.json and imports without
// extension. Nothing is installed for it. Used through scripts/ts-paths-register.mjs.
import { existsSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

const SRC = new URL("../src/", import.meta.url);
const EXTENSIONS = [".ts", ".tsx", "/index.ts"];

function isFile(url) {
  try {
    return statSync(fileURLToPath(url)).isFile();
  } catch {
    return false;
  }
}

function withExtension(url) {
  if (isFile(url)) return url;
  for (const extension of EXTENSIONS) {
    const candidate = new URL(`${url.href}${extension}`);
    if (isFile(candidate)) return candidate;
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const found = withExtension(new URL(specifier.slice(2), SRC));
    if (found) return { url: found.href, shortCircuit: true };
  }
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL) {
    const target = new URL(specifier, context.parentURL);
    if (target.protocol === "file:" && !existsSync(fileURLToPath(target))) {
      const found = withExtension(target);
      if (found) return { url: found.href, shortCircuit: true };
    }
  }
  return nextResolve(specifier, context);
}
