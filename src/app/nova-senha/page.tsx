import type { Metadata } from "next";
import { AppShell, BrandLockup } from "@/ui-kit/AppShell/AppShell";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { savePassword } from "./actions";
import { NewPasswordForm } from "./NewPasswordForm";

export const metadata: Metadata = { title: "Criar nova senha · Orçabeto" };
export const dynamic = "force-dynamic";

/** F4.4, in the recovery session (the proxy sends a request without session to "Entrar"). */
export default function NewPasswordPage() {
  return (
    <AppShell corner={<ThemeToggle />}>
      <header className="flex flex-col gap-2 pt-12 pb-8">
        <BrandLockup />
      </header>
      <main>
        <NewPasswordForm saveAction={savePassword} />
      </main>
    </AppShell>
  );
}
