// The frame of the entry screens (intent 261214, U4; FR6.1, mockups.md "Entrar e criar conta"):
// Entrar, Criar conta, Recuperar senha, Criar nova senha, the recovery link, Convite and Antes de
// começar. The theme button sits at the top right, and the signature comes first, in the middle:
// the face of the kitten, still, the name and the line of the brand. The kitten is decorative; the
// name is text. The welcome and the legal texts keep the smaller `BrandLockup`.
import type { ReactNode } from "react";
import { BrandMascot } from "@/ui-kit/BrandMascot/BrandMascot";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { AppShell } from "./AppShell";

/** The line of the brand, as in docs/marca/README.md. */
export const BRAND_LINE = "Seu dinheiro em ordem. Sozinho ou junto.";

export function EntryShell({ children }: { children: ReactNode }) {
  return (
    <AppShell corner={<ThemeToggle />}>
      <header className="flex flex-col items-center gap-1 pt-12 pb-8 text-center">
        <div className="flex flex-col items-center gap-1" data-testid="brand-lockup">
          <BrandMascot pose="face" animated={false} className="size-[72px]" />
          <span className="font-display text-[28px] leading-[34px] font-extrabold">orçabeto</span>
        </div>
        <p className="text-sm text-muted-foreground" data-testid="brand-line">
          {BRAND_LINE}
        </p>
      </header>
      <main>{children}</main>
    </AppShell>
  );
}
