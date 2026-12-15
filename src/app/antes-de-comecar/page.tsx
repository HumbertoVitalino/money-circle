import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { beforeYouStartFor } from "@/app/_server/account-use-cases";
import { loadLegalDocuments } from "@/app/_server/legal-documents";
import { orSessionEnded } from "@/app/_server/session-ended";
import { deleteAccountAction, signOutAction } from "@/app/(app)/perfil/account-actions";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { AppShell, BrandLockup } from "@/ui-kit/AppShell/AppShell";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { acceptPolicyAction, giveUpSignupAction } from "./actions";
import { BeforeYouStartScreen } from "./BeforeYouStartScreen";

export const metadata: Metadata = { title: "Antes de começar · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * F3 (BR21.4, BR21.5, BR21.24): the proxy sends here every protected page of a person without
 * the acceptance of the current versions. The screen carries the versions it shows, so
 * "Continuar" accepts exactly them.
 */
export default async function BeforeYouStartPage() {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const [{ hasProfile }, { policy, terms }] = await Promise.all([
    orSessionEnded(beforeYouStartFor(identity)),
    loadLegalDocuments(),
  ]);
  return (
    <AppShell corner={<ThemeToggle />}>
      <header className="flex flex-col gap-2 pt-12 pb-8">
        <BrandLockup />
      </header>
      <main>
        <BeforeYouStartScreen
          hasProfile={hasProfile}
          policy={policy}
          terms={terms}
          acceptAction={acceptPolicyAction}
          giveUpAction={giveUpSignupAction}
          signOutAction={signOutAction}
          deleteAccountAction={deleteAccountAction}
        />
      </main>
    </AppShell>
  );
}
