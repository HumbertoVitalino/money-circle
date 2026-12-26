// The drawings of the kitten of Orçabeto (intent 261214, FR3.1): the six poses as data, taken from
// the approved drawings. This is the one source of the symbol: the component (BrandMascot), the
// favicon and the app icons, the share image and the emails all draw from here. The attributes
// have the names React uses; mascot-svg.ts writes the same data as an SVG text.
import { MASCOT_COLORS as C } from "./brand-colors";

/** The parts that move; the CSS of the animations is in src/ui-kit/BrandMascot/mascot.css. */
export type MascotPart = "blink" | "tail" | "breathe" | "zz" | "yarn";

export interface ArtNode {
  tag: "g" | "path" | "circle" | "ellipse" | "rect";
  attrs: Readonly<Record<string, string | number>>;
  part?: MascotPart;
  children?: readonly ArtNode[];
}

export interface MascotDrawing {
  width: number;
  height: number;
  nodes: readonly ArtNode[];
}

export const MASCOT_POSES = ["face", "sitting", "lying", "playing", "sleeping", "curious"] as const;
export type MascotPose = (typeof MASCOT_POSES)[number];

const outline = (strokeWidth: number) => ({ stroke: C.line, strokeWidth });
const joined = (strokeWidth: number) => ({ ...outline(strokeWidth), strokeLinejoin: "round" });
const path = (d: string, attrs: ArtNode["attrs"], part?: MascotPart): ArtNode => ({
  tag: "path",
  attrs: { d, ...attrs },
  ...(part ? { part } : {}),
});
const group = (attrs: ArtNode["attrs"], children: ArtNode[], part?: MascotPart): ArtNode => ({
  tag: "g",
  attrs,
  children,
  ...(part ? { part } : {}),
});
const at = (x: number, y: number, children: readonly ArtNode[], scale = 1): ArtNode => ({
  tag: "g",
  attrs: { transform: `translate(${x} ${y})${scale === 1 ? "" : ` scale(${scale})`}` },
  children,
});

/** 120 × 120. */
const FACE: readonly ArtNode[] = [
  path("M22 60 C17 40 19 19 26 7 C38 13 48 23 55 34", { fill: C.caramel, ...joined(2.6) }),
  path("M98 60 C103 40 101 19 94 7 C82 13 72 23 65 34", { fill: C.caramel, ...joined(2.6) }),
  path(
    "M28 21 C30 30 36 37 43 40 C40 31 35 24 28 21 Z M92 21 C90 30 84 37 77 40 C80 31 85 24 92 21 Z",
    { fill: C.innerEar },
  ),
  path(
    "M15 63 C15 43 35 30 60 30 C85 30 105 43 105 63 C105 82 93 97 79 105 C71 110 65 112 60 112 C55 112 49 110 41 105 C27 97 15 82 15 63 Z",
    { fill: C.coat, ...outline(2.6) },
  ),
  path(
    "M51 33 C55 43 55 52 54 60 C52 70 45 78 45 88 C45 99 52 106 60 106 C68 106 75 99 75 88 C75 78 68 70 66 60 C65 52 65 43 69 33 C64 31 56 31 51 33 Z",
    { fill: C.muzzle, opacity: 0.85 },
  ),
  path("M30 50 C36 47 42 48 46 52 M90 50 C84 47 78 48 74 52", {
    fill: "none",
    stroke: C.muzzle,
    strokeWidth: 5,
    strokeLinecap: "round",
    opacity: 0.6,
  }),
  group(
    {},
    [
      path("M31 64 C35 54 48 54 52 63 C48 72 35 72 31 64 Z", { fill: C.eye, ...outline(2) }),
      path("M68 63 C72 54 85 54 89 64 C85 72 72 72 68 63 Z", { fill: C.eye, ...outline(2) }),
      { tag: "ellipse", attrs: { cx: 42.5, cy: 63.5, rx: 3.4, ry: 5.2, fill: C.line } },
      { tag: "ellipse", attrs: { cx: 77.5, cy: 63.5, rx: 3.4, ry: 5.2, fill: C.line } },
      { tag: "circle", attrs: { cx: 44.4, cy: 60.8, r: 1.4, fill: C.eyeLight } },
      { tag: "circle", attrs: { cx: 79.4, cy: 60.8, r: 1.4, fill: C.eyeLight } },
    ],
    "blink",
  ),
  path("M54.5 84 C55 80.5 65 80.5 65.5 84 L60 89.5 Z", { fill: C.nose, ...joined(1.6) }),
  path("M60 89.5 C59 95 54 96 51 93.5 M60 89.5 C61 95 66 96 69 93.5", {
    fill: "none",
    ...outline(2),
    strokeLinecap: "round",
  }),
  path("M44 90 L10 84 M44 94.5 L11 99 M76 90 L110 84 M76 94.5 L109 99", {
    ...outline(1.2),
    strokeLinecap: "round",
    opacity: 0.5,
  }),
];

/** 160 × 170. */
const SITTING: readonly ArtNode[] = [
  group(
    {},
    [
      path("M112 150 C140 150 150 120 138 100 C134 94 128 98 132 104 C140 120 130 138 110 140", {
        fill: C.caramel,
        ...joined(2.6),
      }),
      path("M131 140 L137 134 M136 126 L143 124 M136 112 L143 113", {
        stroke: C.tailRing,
        strokeWidth: 2.4,
        strokeLinecap: "round",
      }),
    ],
    "tail",
  ),
  path("M40 160 C30 120 42 92 80 90 C118 92 130 120 120 160 Z", { fill: C.coat, ...outline(2.6) }),
  path(
    "M58 160 C58 150 60 144 66 144 C72 144 74 150 74 160 M86 160 C86 150 88 144 94 144 C100 144 102 150 102 160",
    { fill: C.paw, ...outline(2.2) },
  ),
  at(20, 0, FACE),
];

/** 230 × 140. */
const LYING: readonly ArtNode[] = [
  path(
    "M66 128 C58 98 80 70 122 66 C164 62 206 76 212 104 C216 122 202 130 176 130 L80 130 C72 130 68 130 66 128 Z",
    { fill: C.coat, ...outline(2.6) },
  ),
  path("M150 74 C170 72 196 82 206 98", {
    fill: "none",
    stroke: C.backStripe,
    strokeWidth: 6,
    strokeLinecap: "round",
  }),
  path(
    "M206 106 C214 126 186 136 152 134 C134 133 128 127 136 124 C158 127 186 124 198 112",
    { fill: C.caramel, ...joined(2.4) },
    "tail",
  ),
  path("M160 127 L162 133 M174 126 L176 132 M188 121 L192 127", {
    stroke: C.tailRing,
    strokeWidth: 2.4,
    strokeLinecap: "round",
  }),
  at(8, 8, FACE, 0.9),
  path(
    "M38 132 C34 120 42 114 54 114 C64 114 70 120 68 132 Z M76 132 C74 121 82 116 92 116 C102 116 106 122 104 132 Z",
    { fill: C.paw, ...outline(2.2) },
  ),
];

/** 40 × 40: the ball of yarn. */
const YARN: readonly ArtNode[] = [
  group(
    {},
    [
      { tag: "circle", attrs: { cx: 20, cy: 20, r: 15, fill: C.yarn, ...outline(2.2) } },
      path("M8 14 Q20 22 32 12 M7 22 Q20 30 34 20 M12 32 Q22 18 30 8", {
        fill: "none",
        ...outline(1.6),
        strokeLinecap: "round",
      }),
    ],
    "yarn",
  ),
];

/** 200 × 124. */
const SLEEPING: readonly ArtNode[] = [
  group(
    {},
    [
      path(
        "M30 98 C20 72 50 46 100 46 C150 46 182 68 176 94 C172 110 150 114 100 114 C58 114 36 112 30 98 Z",
        { fill: C.coat, ...outline(2.6) },
      ),
      path("M170 92 C172 112 120 118 82 112 C62 108 56 102 64 100 C82 106 128 108 152 98", {
        fill: C.caramel,
        ...joined(2.4),
      }),
    ],
    "breathe",
  ),
  path("M30 62 C28 50 32 40 36 35 C42 41 46 47 48 53", { fill: C.caramel, ...joined(2.4) }),
  path("M72 53 C76 45 84 40 90 38 C92 46 92 56 88 64", { fill: C.caramel, ...joined(2.4) }),
  path(
    "M24 86 C20 64 36 52 58 52 C80 52 92 66 90 84 C88 102 72 110 56 110 C38 110 26 102 24 86 Z",
    { fill: C.coat, ...outline(2.6) },
  ),
  path(
    "M40 92 C40 82 48 78 56 78 C64 78 72 82 72 92 C72 100 64 104 56 104 C48 104 40 100 40 92 Z",
    {
      fill: C.muzzle,
      opacity: 0.75,
    },
  ),
  path("M37 80 Q43 85 49 80 M61 80 Q67 85 73 80", {
    fill: "none",
    ...outline(2.2),
    strokeLinecap: "round",
  }),
  path("M53 89 L59 89 L56 93 Z", { fill: C.nose, ...joined(1.4) }),
  group(
    {
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2.4,
      strokeLinecap: "round",
      strokeLinejoin: "round",
    },
    [path("M96 26 H106 L96 36 H106", {}), path("M114 12 H121 L114 19 H121", {})],
    "zz",
  ),
];

export const MASCOT_ART: Readonly<Record<MascotPose, MascotDrawing>> = {
  /** The symbol: the lockup, the icons and the general error. */
  face: { width: 120, height: 120, nodes: FACE },
  sitting: { width: 160, height: 170, nodes: SITTING },
  lying: { width: 230, height: 140, nodes: LYING },
  /** With the ball of yarn. */
  playing: { width: 210, height: 170, nodes: [...SITTING, at(160, 124, YARN)] },
  sleeping: { width: 200, height: 124, nodes: SLEEPING },
  /** Head to the side, with a question mark in the colour of the text. */
  curious: {
    width: 200,
    height: 170,
    nodes: [
      { tag: "g", attrs: { transform: "rotate(-8 80 120)" }, children: SITTING },
      path("M168 40 Q168 26 180 26 Q192 26 192 38 Q192 46 182 50 V58 M182 70 V71", {
        fill: "none",
        stroke: "currentColor",
        strokeWidth: 3.4,
        strokeLinecap: "round",
      }),
    ],
  },
};
