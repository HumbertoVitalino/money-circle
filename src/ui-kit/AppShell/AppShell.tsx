// Central column of up to 480 px on larger screens, with the mobile side margin (FR10.2,
// mockups "Computador"). Work 261209-usability-quick-wins (FR2.4): the bottom space grows by the
// height of the bottom navigation bar when it is on the page (`--bottom-nav-offset`).
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BrandMascot } from "@/ui-kit/BrandMascot/BrandMascot";

export function AppShell({
  children,
  corner,
}: {
  children: ReactNode;
  /** The top right corner of the screens without a header of their own: the theme button. */
  corner?: ReactNode;
}) {
  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-6 pb-[calc(7rem+var(--bottom-nav-offset,0px))]">
      {corner ? <div className="absolute top-4 right-4 z-10">{corner}</div> : null}
      {children}
    </div>
  );
}

/**
 * The signature of Orçabeto (intent 261214, FR3.1): the face of the kitten, still, and the name in
 * lower case in the hand-lettered font. The name is text, and the symbol is decorative.
 */
export function BrandLockup({ size = "default" }: { size?: "default" | "small" }) {
  const small = size === "small";
  return (
    <div
      className={cn("flex items-center", small ? "gap-1.5" : "gap-3")}
      data-testid="brand-lockup"
    >
      <BrandMascot pose="face" animated={false} className={small ? "size-[30px]" : "size-10"} />
      <span
        className={cn(
          "font-display font-extrabold",
          small ? "text-xl leading-6" : "text-[28px] leading-[34px]",
        )}
      >
        orçabeto
      </span>
    </div>
  );
}
