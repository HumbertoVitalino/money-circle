// The kitten as an SVG text (intent 261214, FR3.1), for the places with no React page around:
// src/app/icon.svg (written by scripts/brand-icon.mjs), the app icons and the share image, which
// next/og draws from a `data:` address, so nothing is fetched from anywhere.
import { BRAND_COLORS } from "./brand-colors";
import { type ArtNode, MASCOT_ART, type MascotPose } from "./mascot-art";

const attribute = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

function attributes(attrs: ArtNode["attrs"]): string {
  return Object.entries(attrs)
    .map(([name, value]) => ` ${attribute(name)}="${value}"`)
    .join("");
}

function markup(node: ArtNode): string {
  const open = `<${node.tag}${attributes(node.attrs)}`;
  return node.children
    ? `${open}>${node.children.map(markup).join("")}</${node.tag}>`
    : `${open}/>`;
}

const SVG = 'xmlns="http://www.w3.org/2000/svg"';

/** One pose, without background and without animation. */
export function mascotSvg(pose: MascotPose): string {
  const { width, height, nodes } = MASCOT_ART[pose];
  return `<svg ${SVG} viewBox="0 0 ${width} ${height}">${nodes.map(markup).join("")}</svg>`;
}

/** The app icon: the face over the apricot, with the rounded corners unless the system cuts them. */
export function brandIconSvg({ rounded = true }: { rounded?: boolean } = {}): string {
  const side = 148;
  const inset = (side - MASCOT_ART.face.width) / 2;
  const background: ArtNode = {
    tag: "rect",
    attrs: {
      width: side,
      height: side,
      ...(rounded ? { rx: 32 } : {}),
      fill: BRAND_COLORS["apricot-500"],
    },
  };
  const face: ArtNode = {
    tag: "g",
    attrs: { transform: `translate(${inset} ${inset})` },
    children: MASCOT_ART.face.nodes,
  };
  return `<svg ${SVG} viewBox="0 0 ${side} ${side}">${markup(background)}${markup(face)}</svg>`;
}

/** The same SVG as an address for `<img>` in next/og. */
export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}
