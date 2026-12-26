import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { switchOrganizerAction } from "@/app/(app)/organizer-actions";
import { loadJoinedOrganizerFor } from "@/app/_server/onboarding-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { AppShell, BrandLockup } from "@/ui-kit/AppShell/AppShell";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { JoinedScreen } from "../JoinedScreen";

export const metadata: Metadata = { title: "Você entrou · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * /boas-vindas/organizador/[id] (intent 261220, FR4.3): the confirmation after accepting an
 * invitation. Only for an active member of a shared organizer; anyone else goes to the panel, with
 * no word about whether it exists.
 */
export default async function JoinedPage({ params }: { params: Promise<{ id: string }> }) {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const { id } = await params;
  const organizer = await orSessionEnded(loadJoinedOrganizerFor(identity, id));
  if (!organizer.ok) redirect("/painel");
  return (
    <AppShell corner={<ThemeToggle />}>
      <header className="mt-4 flex h-11 items-center">
        <BrandLockup size="small" />
      </header>
      <main className="flex flex-1 flex-col">
        <JoinedScreen organizer={organizer.value} switchAction={switchOrganizerAction} />
      </main>
    </AppShell>
  );
}
