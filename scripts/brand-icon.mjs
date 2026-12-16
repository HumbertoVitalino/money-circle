#!/usr/bin/env node
// Intent 261214 (FR3.1, FR3.4): writes src/app/icon.svg, the favicon, from the one source of the
// symbol (src/ui-kit/brand/mascot-art.ts). Run it after a change in the drawing or in the palette:
//   node scripts/brand-icon.mjs
// src/ui-kit/brand/brand-rules.test.ts fails when the file differs from the drawing.
import { writeFileSync } from "node:fs";
import "./ts-paths-register.mjs";

const { brandIconSvg } = await import("../src/ui-kit/brand/mascot-svg.ts");
const target = new URL("../src/app/icon.svg", import.meta.url);
writeFileSync(target, `${brandIconSvg()}\n`);
console.log("src/app/icon.svg gerado do desenho da marca.");
