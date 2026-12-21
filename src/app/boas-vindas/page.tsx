import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { deferWelcomeAction } from "@/app/(app)/balance-actions";
import { chooseUsageAction, createFirstOrganizerAction } from "@/app/(app)/onboarding-actions";
import { inviteAction, switchOrganizerAction } from "@/app/(app)/organizer-actions";
import { createIncomeSourceAction } from "@/app/(app)/perfil/rendimentos/actions";
import { loadFirstStepsFor } from "@/app/_server/onboarding-use-cases";
import { orSessionEnded } from "@/app/_server/session-ended";
import { startingStep } from "@/onboarding/domain/guided-flow";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { monthOf } from "@/shared-kernel/month-ref";
import { AppShell, BrandLockup } from "@/ui-kit/AppShell/AppShell";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { GuidedSteps } from "./GuidedSteps";

export const metadata: Metadata = { title: "Primeiros passos · Orçabeto" };
export const dynamic = "force-dynamic";

/**
 * The guided steps (intent 261220; FR1.1 to FR1.7): the panel sends here whoever just arrived, and
 * the card "Primeiros passos" comes back to one step with `?passo=` (FR5.1). It comes after the
 * acceptance of the legal texts, which the proxy enforces on every protected page (NFR2). The page
 * never redirects when nothing is missing: each answer reads it again, and the last one has to show
 * the summary; GuidedSteps goes to the panel when there was nothing to do from the start.
 */
export default async function GuidedStepsPage({
  searchParams,
}: {
  searchParams: Promise<{ passo?: string | string[] }>;
}) {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");
  const { passo } = await searchParams;
  const now = new Date();
  const facts = await orSessionEnded(loadFirstStepsFor(identity));
  // Never a dead end: without the facts the app opens on the panel, which shows its own states.
  // The month in the address keeps the panel from sending her back.
  if (!facts.ok) redirect(`/painel?mes=${monthOf(now)}`);
  return (
    <AppShell corner={<ThemeToggle />}>
      <header className="mt-4 flex h-11 items-center">
        <BrandLockup size="small" />
      </header>
      <main className="flex flex-1 flex-col">
        <GuidedSteps
          initial={facts.value}
          start={startingStep(facts.value, passo)}
          currentMonth={monthOf(now)}
          chooseAction={chooseUsageAction}
          createAction={createFirstOrganizerAction}
          inviteAction={inviteAction}
          incomeAction={createIncomeSourceAction}
          switchAction={switchOrganizerAction}
          leaveAction={deferWelcomeAction}
        />
      </main>
    </AppShell>
  );
}
