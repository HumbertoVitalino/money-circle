// Intent 261214 (FR3.1): the icon of the home screen on the iPhone, 180 px, the face of the kitten
// over the apricot. No rounded corners: the system cuts them.
import { ImageResponse } from "next/og";
import { brandIconSvg, svgDataUrl } from "@/ui-kit/brand/mascot-svg";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element -- next/og draws plain <img>.
    <img src={svgDataUrl(brandIconSvg({ rounded: false }))} {...size} alt="" />,
    size,
  );
}
