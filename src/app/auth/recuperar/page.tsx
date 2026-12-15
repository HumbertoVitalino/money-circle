import type { Metadata } from "next";
import { AppShell, BrandLockup } from "@/ui-kit/AppShell/AppShell";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { continueRecovery } from "./actions";
import { RecoveryContinue } from "./RecoveryContinue";

// The token is in the address: never send it as a referrer, never cache the page (NFR7.16).
export const metadata: Metadata = { title: "Criar nova senha · Orçabeto", referrer: "no-referrer" };
export const dynamic = "force-dynamic";

/** GET /auth/recuperar?token_hash=… from the recovery email (F4.3). Spends nothing by itself. */
export default async function RecoveryLinkPage({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string }>;
}) {
  const { token_hash: tokenHash } = await searchParams;
  return (
    <AppShell corner={<ThemeToggle />}>
      <header className="flex flex-col gap-2 pt-12 pb-8">
        <BrandLockup />
      </header>
      <main>
        <RecoveryContinue
          tokenHash={typeof tokenHash === "string" ? tokenHash.slice(0, 200) : ""}
          continueAction={continueRecovery}
        />
      </main>
    </AppShell>
  );
}
