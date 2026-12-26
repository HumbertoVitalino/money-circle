// The panel (intent 261206, U4; R1, F1, F4, BR5.1 to BR5.8): where the person lands. It is
// rendered on the server for every request (NFR9.1); the month computation starts before the
// blocks (NFR1.40), which all read it through the same request memory (NFR1.36) and stream in
// one by one, each in its own Suspense and BlockErrorBoundary (F4.2, NFR3.32). The route has no
// loading.tsx on purpose: a route-level fallback would be the whole first part of the response and
// the header, the month selector and the titles would only come after the awaits below; without it
// they go out in the first part, with the skeleton of each block (performance-design.md, NFR1.40;
// R1 "Carregando": the month selector already answers). Intent 261214 (FR6.1): the balance card
// is the exception. Its "Saldo final" in the large reading type is the largest text of the panel,
// the LCP element; streamed after the header, it was painted only after the page's scripts had run,
// and Lighthouse's simulated LCP then counted all of them (about 3.4 s against 0.9 s). It goes out
// in the first part with the header: the first byte waits for the month computation, which the
// page starts before the blocks anyway.
// The blocks show with their slices (BR5.8): cartões with U5, investimentos with U6 (F8); VR/VA
// comes with its slice. Without "?mes=",
// a person who has not left the guided first steps goes to them (intent 261220, FR1.1, FR1.6).
// Work 261209-usability-quick-wins (FR3, NFR2): the (+) of the quick record, outside the blocks
// and their Suspense; the form's code loads only when it is tapped.
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { guidedStepsOpenFor } from "@/app/_server/onboarding-use-cases";
import { computeMonthFor, currentMonth } from "@/app/_server/personal-balance-use-cases";
import { requestMeta } from "@/app/_server/request";
import { orSessionEnded } from "@/app/_server/session-ended";
import { getIdentity } from "@/platform/auth/identity";
import { nextCookieJar } from "@/platform/auth/next-cookies";
import { civilDateInSaoPaulo } from "@/shared-kernel/month-ref";
import { BrandLockup } from "@/ui-kit/AppShell/AppShell";
import { BlockErrorBoundary } from "@/ui-kit/BlockErrorBoundary/BlockErrorBoundary";
import { Icon } from "@/ui-kit/Icon/Icon";
import { LoadingRows } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { recordTransactionAction } from "../actions";
import { createCardAction } from "../cartoes/actions";
import {
  panelRecordContextAction,
  recordOptionsAction,
  undoTransactionAction,
} from "../ledger-actions";
import {
  BalanceBlock,
  BenefitsBlock,
  BLOCK_MESSAGES,
  BlockLoading,
  BlockSection,
  CardsBlock,
  CategoriesBlock,
  FirstStepsBlock,
  ExpensesBlock,
  OrganizersBlock,
  PendingBlock,
  SavingsBlock,
} from "./blocks";
import { PanelMonthNav } from "./PanelClient";
import { panelMonthOf } from "./panel-month";
import { PanelQuickAdd } from "./PanelQuickAdd";
import { personInitial } from "./person-initial";

export const metadata: Metadata = { title: "Painel · Orçabeto" };
export const dynamic = "force-dynamic";

export default async function PanelPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string | string[] }>;
}) {
  const identity = await getIdentity(await nextCookieJar());
  if (!identity) redirect("/entrar");

  const now = new Date();
  const [{ correlationId }, { mes }] = await Promise.all([requestMeta(), searchParams]);
  const current = currentMonth(now);
  const month = panelMonthOf(mes, current);

  // Intent 261220 (FR1.1, FR1.6): the guided steps, only when she arrives without a month in the
  // address.
  if (mes === undefined && (await orSessionEnded(guidedStepsOpenFor(identity)))) {
    redirect("/boas-vindas");
  }

  // NFR1.40: the computation starts now; each block awaits the same promise. A failure here is
  // shown by each block itself.
  void computeMonthFor(identity, month, { correlationId }).catch(() => undefined);

  const block = { session: identity, month, currentMonth: current, options: { correlationId } };
  const today = civilDateInSaoPaulo(now);
  const initial = personInitial(identity);

  return (
    <>
      <header className="flex items-center justify-between gap-4 pt-6">
        <h1 className="sr-only">Painel</h1>
        <BrandLockup size="small" />
        <div className="flex shrink-0 items-center gap-2">
          <ThemeToggle />
          <Link
            href="/perfil"
            aria-label="Perfil"
            data-testid="profile-link"
            className="flex size-11 items-center justify-center rounded-full bg-secondary text-[15px] font-bold text-secondary-foreground hover:bg-secondary/80"
          >
            {initial ? <span aria-hidden="true">{initial}</span> : <Icon name="profile" />}
          </Link>
        </div>
      </header>
      <PanelMonthNav month={month} currentMonth={current} />

      {/* Another month starts the blocks over, error boundaries included (BR5.6). Intent 261214, U3
          (FR9.1): the first five cards settle when the panel opens, 40 ms apart (`motion-settle`,
          src/app/globals.css); the balance card, the first one and the LCP element, only rises,
          never transparent, so its paint is not delayed. */}
      <main key={month} className="motion-settle">
        {/* Intent 261214 (FR6.1, NFR1.40): the "Saldo final" of the highlight card is the LCP
            element, so the card goes out in the first part of the response, painted with the header
            and before the page's scripts run; the other blocks still stream. Without a Suspense the
            card never throws: BalanceBlock shows its own error card. */}
        <BlockErrorBoundary message={BLOCK_MESSAGES.balance} block="balance">
          <BalanceBlock {...block} />
        </BlockErrorBoundary>

        {/* Intent 261220 (FR5.1): "Primeiros passos", after the balance, which stays in the first
            part of the response; nothing holds its place, since most people do not have it. */}
        <BlockErrorBoundary message={BLOCK_MESSAGES.firstSteps} block="first-steps">
          <Suspense fallback={null}>
            <FirstStepsBlock session={block.session} options={block.options} />
          </Suspense>
        </BlockErrorBoundary>

        <BlockErrorBoundary message={BLOCK_MESSAGES.pending} block="pending">
          <Suspense fallback={null}>
            <PendingBlock {...block} />
          </Suspense>
        </BlockErrorBoundary>

        {/* Intent 261206, U5 (NFR1.53): the cards in their own Suspense and boundary. */}
        <BlockErrorBoundary message={BLOCK_MESSAGES.cards} block="cards">
          <Suspense fallback={null}>
            <CardsBlock session={block.session} />
          </Suspense>
        </BlockErrorBoundary>

        {/* Intent 261206, U6 (F8, NFR1.62): the boxes in their own Suspense and boundary. */}
        <BlockErrorBoundary message={BLOCK_MESSAGES.savings} block="savings">
          <Suspense fallback={<BlockLoading />}>
            <SavingsBlock session={block.session} options={block.options} />
          </Suspense>
        </BlockErrorBoundary>

        {/* Intent 261206, U7 (F9, NFR1.70): VR/VA in its own Suspense and boundary. */}
        <BlockErrorBoundary message={BLOCK_MESSAGES.benefits} block="benefits">
          <Suspense fallback={<BlockLoading />}>
            <BenefitsBlock session={block.session} options={block.options} />
          </Suspense>
        </BlockErrorBoundary>

        <BlockSection id="panel-organizers" title="Gastos por organizador">
          <BlockErrorBoundary message={BLOCK_MESSAGES.organizers} block="organizers">
            <Suspense fallback={<LoadingRows rows={2} />}>
              <OrganizersBlock {...block} />
            </Suspense>
          </BlockErrorBoundary>
        </BlockSection>

        <BlockSection id="panel-categories" title="Gastos por categoria (minha parte)">
          <BlockErrorBoundary message={BLOCK_MESSAGES.categories} block="categories">
            <Suspense fallback={<LoadingRows rows={3} />}>
              <CategoriesBlock {...block} />
            </Suspense>
          </BlockErrorBoundary>
        </BlockSection>

        <BlockSection id="panel-expenses" title="Gastos do mês">
          <BlockErrorBoundary message={BLOCK_MESSAGES.expenses} block="expenses">
            <Suspense fallback={<LoadingRows rows={5} />}>
              <ExpensesBlock {...block} today={today} />
            </Suspense>
          </BlockErrorBoundary>
        </BlockSection>
      </main>

      <PanelQuickAdd
        today={today}
        contextAction={panelRecordContextAction}
        recordOptionsAction={recordOptionsAction}
        recordAction={recordTransactionAction}
        undoAction={undoTransactionAction}
        createCardAction={createCardAction}
      />
    </>
  );
}
