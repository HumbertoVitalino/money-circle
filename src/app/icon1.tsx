// Intent 261214 (FR3.1): the 512 px icon, next to the favicon src/app/icon.svg, for who does not
// read SVG icons: the same face over the apricot.
import { ImageResponse } from "next/og";
import { brandIconSvg, svgDataUrl } from "@/ui-kit/brand/mascot-svg";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element -- next/og draws plain <img>.
    <img src={svgDataUrl(brandIconSvg())} {...size} alt="" />,
    size,
  );
}
