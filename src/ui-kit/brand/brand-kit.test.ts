import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MASCOT_ART, MASCOT_POSES } from "./mascot-art";
import { mascotSvg } from "./mascot-svg";

// Intent 261214, U5 (FR11.1): the brand kit of docs/marca/kit/, written by
// `node scripts/brand-kit.mjs` from the one source of the drawing. The images have the sizes the
// social networks ask for, read from the PNG header (never compared pixel by pixel), and each
// pose the guide shows is exactly what the drawing gives today: change the drawing and this test
// fails until the script runs again.
const KIT = join(process.cwd(), "docs", "marca", "kit");
const POSES = join(KIT, "poses");

const PNG_SIGNATURE = "89504e470d0a1a0a";

/** The size in the IHDR chunk of a PNG, or null when the bytes are not a PNG. */
function pngSize(bytes: Buffer): { width: number; height: number } | null {
  if (bytes.length < 24 || bytes.subarray(0, 8).toString("hex") !== PNG_SIGNATURE) return null;
  if (bytes.subarray(12, 16).toString("latin1") !== "IHDR") return null;
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

/** What is wrong with a folder of poses: a pose without a file, a file of no pose, a changed one. */
function poseProblems(files: Record<string, string>): string[] {
  const problems: string[] = [];
  for (const pose of MASCOT_POSES) {
    const file = files[`${pose}.svg`];
    if (file === undefined) problems.push(`falta ${pose}.svg`);
    else if (file !== `${mascotSvg(pose)}\n`) problems.push(`${pose}.svg difere do desenho`);
  }
  const known = new Set(MASCOT_POSES.map((pose) => `${pose}.svg`));
  for (const name of Object.keys(files)) {
    if (!known.has(name)) problems.push(`${name} não é uma pose`);
  }
  return problems;
}

const kitPoses = () =>
  Object.fromEntries(
    readdirSync(POSES).map((name) => [name, readFileSync(join(POSES, name), "utf8")]),
  );

describe("the images of the kit (FR11.1)", () => {
  it.each([
    ["avatar.png", 1080, 1080],
    ["capa.png", 1500, 500],
  ])("%s is a PNG of %i x %i", (file, width, height) => {
    const path = join(KIT, file);
    expect(existsSync(path), `rode node scripts/brand-kit.mjs (${file})`).toBe(true);
    expect(pngSize(readFileSync(path))).toEqual({ width, height });
  });

  it("reads the size only from a real PNG header", () => {
    expect(pngSize(Buffer.from("<svg></svg>"))).toBeNull();
    expect(pngSize(Buffer.alloc(8))).toBeNull();
    const header = Buffer.alloc(24);
    Buffer.from(PNG_SIGNATURE, "hex").copy(header);
    header.write("IHDR", 12, "latin1");
    header.writeUInt32BE(1500, 16);
    header.writeUInt32BE(500, 20);
    expect(pngSize(header)).toEqual({ width: 1500, height: 500 });
  });
});

describe("the poses of the kit (FR3.1, FR12.1)", () => {
  it("has one SVG for each pose of BrandMascot, equal to the drawing of today, and nothing more", () => {
    expect(MASCOT_POSES).toEqual(Object.keys(MASCOT_ART));
    expect(poseProblems(kitPoses())).toEqual([]);
  });

  it("finds a missing pose, a changed one and a file that is no pose", () => {
    const files = kitPoses();
    const withoutFace = Object.fromEntries(
      Object.entries(files).filter(([name]) => name !== "face.svg"),
    );
    expect(poseProblems(withoutFace)).toEqual(["falta face.svg"]);
    expect(poseProblems({ ...files, "lying.svg": files["lying.svg"]!.replace("#", "#0") })).toEqual(
      ["lying.svg difere do desenho"],
    );
    expect(poseProblems({ ...files, "extra.svg": "<svg/>" })).toEqual(["extra.svg não é uma pose"]);
  });

  it("draws each pose with nothing from outside and the size of the drawing", () => {
    for (const pose of MASCOT_POSES) {
      const svg = readFileSync(join(POSES, `${pose}.svg`), "utf8");
      const { width, height } = MASCOT_ART[pose];
      expect(svg).toContain(`viewBox="0 0 ${width} ${height}"`);
      expect(svg).not.toMatch(/href=|<image|<script|url\(/);
    }
  });
});
