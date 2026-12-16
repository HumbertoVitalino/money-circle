import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { deferWelcomeAction } from "@/app/(app)/balance-actions";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { AppShell, BrandLockup } from "@/ui-kit/AppShell/AppShell";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { WelcomeScreen } from "./WelcomeScreen";

export const metadata: Metadata = { title: "Boas-vindas · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * Intent 261206, U4 (R2, F1): the panel sends here a person without any income source, without a
 * starting wealth and who never chose "Fazer depois" (BR2.1). It comes after the acceptance of the
 * legal texts, which the proxy enforces on every protected page (BR2.2).
 */
export default async function WelcomePage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  return (
    <AppShell corner={<ThemeToggle />}>
      <header className="mt-4 flex h-11 items-center">
        <BrandLockup size="small" />
      </header>
      <main className="flex flex-1 flex-col">
        <WelcomeScreen deferAction={deferWelcomeAction} />
      </main>
    </AppShell>
  );
}
