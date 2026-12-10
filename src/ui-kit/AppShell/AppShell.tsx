// Central column of up to 480 px on larger screens, with the mobile side margin (FR10.2,
// mockups "Computador"). Work 261209-usability-quick-wins (FR2.4): the bottom space grows by the
// height of the bottom navigation bar when it is on the page (`--bottom-nav-offset`).
import type { ReactNode } from "react";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col px-6 pb-[calc(7rem+var(--bottom-nav-offset,0px))]">
      {children}
    </div>
  );
}

export function BrandLockup() {
  return (
    <div className="flex items-center gap-3">
      {/* Orçabeto mark (design-system/Orçabeto/assets/Logos), same drawing in the "Grafite e
          coral" colours (intent 261209, FR1.4): a graphite disc, an ivory letter and the coral
          ring and cedilla, the same in both themes. */}
      <svg aria-hidden="true" viewBox="0 0 64 64" className="size-10">
        <circle cx="32" cy="32" r="30" fill="var(--ink-900)" />
        <circle cx="32" cy="32" r="24.5" fill="none" stroke="var(--gold-500)" strokeWidth="1.5" />
        <path
          d="M40.5 22.6 A11.5 11.5 0 1 0 40.5 37.4"
          fill="none"
          stroke="var(--ivory-100)"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <path
          d="M32 41.6 V44.2 Q36.2 44.6 36 47.4 Q35.7 50.4 30.6 50"
          fill="none"
          stroke="var(--gold-500)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className="font-display text-[28px] leading-[34px] font-semibold tracking-tight">
        Orçabeto
      </span>
    </div>
  );
}
