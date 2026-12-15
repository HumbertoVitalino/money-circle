// Intent 261214, U5 (FR10.1, NFR5): the logo of the emails, /email/logo.png. Email clients load no
// web font and no SVG, so the signature (the face of the kitten and "orçabeto" in Shantell Sans) is
// drawn here as a PNG, at 2x (360x96, shown at 180x48), from the one source of the drawing. It is
// generated at build time, like the share image, and served by the site itself: no origin is added
// to the security policy. The background is the opaque paper of the card, so the logo stays
// readable when a mail client darkens the message. The proxy's matcher already skips `.png`.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { BRAND_COLORS } from "@/ui-kit/brand/brand-colors";
import { mascotSvg, svgDataUrl } from "@/ui-kit/brand/mascot-svg";

export const dynamic = "force-static";

/** The size of the image; the emails show it at half, 180x48. */
const SIZE = { width: 360, height: 96 } as const;

/**
 * A long cache (30 days), but not `immutable`: the address has no version, and a new drawing must
 * still reach the mail clients that fetch the logo again.
 */
const CACHE_CONTROL = "public, max-age=2592000, no-transform";

export async function GET() {
  const font = await readFile(
    join(process.cwd(), "docs", "marca", "fontes", "ShantellSans-ExtraBold.ttf"),
  );
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        gap: 14,
        padding: "0 8px",
        fontFamily: "Shantell Sans",
        background: BRAND_COLORS["paper-0"],
        color: BRAND_COLORS["ink-900"],
      }}
    >
      {/* next/og only understands a plain <img>; this route is no metadata route, so the rule
          applies on every system and the disable below is always needed. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={svgDataUrl(mascotSvg("face"))} width={80} height={80} alt="" />
      <div style={{ display: "flex", fontSize: 52, letterSpacing: -1 }}>orçabeto</div>
    </div>,
    {
      ...SIZE,
      fonts: [{ name: "Shantell Sans", data: font, weight: 800, style: "normal" }],
      headers: { "Cache-Control": CACHE_CONTROL },
    },
  );
}
