import type { ReactNode } from "react";
import { AppShell, BrandLockup } from "@/ui-kit/AppShell/AppShell";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell corner={<ThemeToggle />}>
      <header className="flex flex-col gap-2 pt-12 pb-8">
        <BrandLockup />
        <p className="text-[15px] leading-[22px] text-muted-foreground">
          Seu dinheiro, em ordem. Sozinho ou junto.
        </p>
      </header>
      <main>{children}</main>
    </AppShell>
  );
}
