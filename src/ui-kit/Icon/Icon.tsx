// Icon (intent 261214, FR3.4): the icons drawn for Orçabeto, in the colour of the text. Always
// decorative: the name of the button, of the link or of the category is written next to it or in
// its `aria-label`. The size comes from the class ("size-5" when absent).
import { cn } from "@/lib/utils";
import { type IconDrawing, type IconName, ICONS } from "./icon-paths";

export interface IconProps {
  name: IconName;
  className?: string;
}

export function Icon({ name, className }: IconProps) {
  const { d, strokeWidth = 1.75 }: IconDrawing = ICONS[name];
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      data-icon={name}
      className={cn("size-5 shrink-0", className)}
    >
      <path d={d} />
    </svg>
  );
}
