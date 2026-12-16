// BrandMascot (intent 261214, FR3.1, FR9.1): the kitten of Orçabeto in one of her six poses. She is
// always decorative: the text next to her says everything, so the drawing is hidden from screen
// readers. `animated` turns on the blink, the tail, the breath, the Zz and the yarn of the pose;
// the CSS (mascot.css) moves them only when the person did not ask for less motion. She never goes
// in a block with amounts (FR3.3). No state, so it renders on the server too.
import { createElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { type ArtNode, MASCOT_ART, type MascotPose } from "@/ui-kit/brand/mascot-art";

export interface BrandMascotProps {
  pose: MascotPose;
  /** False for the symbol (the lockup) and wherever she has to stay still. */
  animated?: boolean;
  /** The size and the colour of the Zz and of the question mark (`currentColor`). */
  className?: string;
}

function draw(nodes: readonly ArtNode[], animated: boolean): ReactNode {
  return nodes.map((node, index) =>
    createElement(
      node.tag,
      {
        key: index,
        ...node.attrs,
        ...(animated && node.part ? { className: `mascot-${node.part}` } : {}),
      },
      node.children ? draw(node.children, animated) : undefined,
    ),
  );
}

export function BrandMascot({ pose, animated = true, className }: BrandMascotProps) {
  const { width, height, nodes } = MASCOT_ART[pose];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${width} ${height}`}
      data-testid="brand-mascot"
      data-pose={pose}
      data-animated={animated}
      className={cn("shrink-0", className)}
    >
      {draw(nodes, animated)}
    </svg>
  );
}
