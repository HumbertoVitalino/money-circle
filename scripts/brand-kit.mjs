#!/usr/bin/env node
// Intent 261214, U5 (FR11.1): writes the brand kit of docs/marca/kit/ from the one source of the
// drawing (src/ui-kit/brand/mascot-art.ts) and the palette (brand-colors.ts):
//   - avatar.png, 1080x1080: the face of the kitten over the apricot, for social profiles;
//   - capa.png, 1500x500: cream, the signature, the line of the brand and the kitten lying down;
//   - poses/<pose>.svg: each pose of BrandMascot, for the brand guide (docs/marca/README.md).
// The images are drawn with next/og, as the share image, with the letters of the font file of
// docs/marca/fontes (next/og reads no woff2). Run it after a change in the drawing or the palette:
//   node scripts/brand-kit.mjs
// src/ui-kit/brand/brand-kit.test.ts fails when a pose differs from the drawing.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
// The package of next has no export map, so Node needs the file name of next/og.
import { ImageResponse } from "next/og.js";
import { createElement as h } from "react";
import "./ts-paths-register.mjs";

const { BRAND_COLORS } = await import("../src/ui-kit/brand/brand-colors.ts");
const { MASCOT_ART, MASCOT_POSES } = await import("../src/ui-kit/brand/mascot-art.ts");
const { mascotSvg, svgDataUrl } = await import("../src/ui-kit/brand/mascot-svg.ts");
const { LANDING_META } = await import("../src/app/_landing/landing-content.ts");

const KIT = new URL("../docs/marca/kit/", import.meta.url);
const POSES = new URL("poses/", KIT);
const FONT = readFileSync(
  new URL("../docs/marca/fontes/ShantellSans-ExtraBold.ttf", import.meta.url),
);

/** A PNG drawn by next/og, as bytes. */
async function png(element, size) {
  const response = new ImageResponse(element, {
    ...size,
    fonts: [{ name: "Shantell Sans", data: FONT, weight: 800, style: "normal" }],
  });
  if (!response.ok) throw new Error(`next/og respondeu HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

const pose = (name, width) => {
  const { width: w, height } = MASCOT_ART[name];
  return h("img", {
    src: svgDataUrl(mascotSvg(name)),
    width,
    height: Math.round((width * height) / w),
    alt: "",
  });
};

function avatar() {
  return h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: BRAND_COLORS["apricot-500"],
      },
    },
    // Inside the circle that social networks cut out of the square.
    pose("face", 640),
  );
}

function cover() {
  return h(
    "div",
    {
      style: {
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0 96px",
        fontFamily: "Shantell Sans",
        background: BRAND_COLORS["cream-50"],
        color: BRAND_COLORS["ink-900"],
      },
    },
    h(
      "div",
      { style: { display: "flex", flexDirection: "column", gap: 20 } },
      h(
        "div",
        { style: { display: "flex", alignItems: "center", gap: 24 } },
        pose("face", 136),
        h("div", { style: { display: "flex", fontSize: 112, letterSpacing: -2 } }, "orçabeto"),
      ),
      h("div", { style: { display: "flex", fontSize: 36 } }, LANDING_META.headline),
    ),
    pose("lying", 440),
  );
}

mkdirSync(POSES, { recursive: true });
writeFileSync(new URL("avatar.png", KIT), await png(avatar(), { width: 1080, height: 1080 }));
writeFileSync(new URL("capa.png", KIT), await png(cover(), { width: 1500, height: 500 }));
for (const name of MASCOT_POSES) {
  writeFileSync(new URL(`${name}.svg`, POSES), `${mascotSvg(name)}\n`);
}
console.log(
  `docs/marca/kit gerado do desenho da marca: avatar.png, capa.png e ${MASCOT_POSES.length} poses.`,
);
