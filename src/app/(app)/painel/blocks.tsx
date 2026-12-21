// The blocks of the panel (intent 261206, U4; R1, F4, BR5.2 to BR5.8, BR6.6), each one an async
// Server Component the page puts in its own Suspense and BlockErrorBoundary: they load each one by
// itself, and one that fails shows its own notice with [Tentar de novo] while the others go on
// (F4.2, NFR3.32). They all read the same month computation of the request (NFR1.36), which the
// page started before them (NFR1.40). A read that answers a failure renders the block's notice; a
// defect (a sum that does not close or overflows) throws and reaches the boundary, already logged
// with the request's code (NFR7.19). Intent 261214: the balance block is the one the page renders
// outside a Suspense (the LCP element goes out in the first part); it turns a defect into its notice.
import Link from "next/link";
import { unstable_rethrow } from "next/navigation";
import type { ReactNode } from "react";
import {
  type BalanceOptions,
  loadBalanceBlock,
  loadCategoriesBlock,
  loadMonthExpensesFor,
  loadOrganizersBlock,
  loadPendingBlock,
} from "@/app/_server/personal-balance-use-cases";
import { loadCardListFor } from "@/app/_server/card-use-cases";
import { loadBenefitsFor } from "@/app/_server/benefits-use-cases";
import { loadFirstStepsBlock } from "@/app/_server/onboarding-use-cases";
import { loadSavingsListFor } from "@/app/_server/savings-use-cases";
import { formatBRL } from "@/shared-kernel/format-brl";
import { loadMonthEntries } from "@/app/_server/personal-income-use-cases";
import type { JoinedCategory } from "@/personal-balance/domain/category-key";
import type { PersonSession } from "@/platform/db/person-transaction";
import { BlockError } from "@/ui-kit/BlockErrorBoundary/BlockErrorBoundary";
import { buttonVariants } from "@/ui-kit/Button/Button";
import { CardList } from "@/ui-kit/CardList/CardList";
import type { CategoryBar } from "@/ui-kit/CategoryBars/CategoryBars";
import { monthWord, signedAmount } from "@/ui-kit/PersonBalanceCard/balance-lines";
import { PersonBalanceCard } from "@/ui-kit/PersonBalanceCard/PersonBalanceCard";
import { EmptyState, LoadingRows } from "@/ui-kit/States/States";
import {
  addOneOffAction,
  removeOneOffAction,
  saveMonthIncomeAction,
} from "../perfil/rendimentos/actions";
import { BENEFITS_TEXTS, SAVINGS_TEXTS } from "../messages";
import { dismissFirstStepsAction } from "../onboarding-actions";
import { switchOrganizerAction } from "../organizer-actions";
import { ExpenseLines, FROZEN_LINE, LEFT_LINE } from "./ExpenseLines";
import { PanelCategories, PanelOrganizers } from "./PanelClient";
import { panelHref } from "./panel-month";
import { PanelFirstSteps } from "./PanelFirstSteps";
import { PanelIncomeEntries } from "./PanelIncomeEntries";

export interface BlockProps {
  session: PersonSession;
  month: string;
  currentMonth: string;
  options: BalanceOptions;
}

export const BLOCK_MESSAGES = {
  balance: "Não foi possível carregar o saldo.",
  pending: "Não foi possível carregar as pendências.",
  organizers: "Não foi possível carregar os organizadores.",
  categories: "Não foi possível carregar as categorias.",
  expenses: "Não foi possível carregar os gastos.",
  // Intent 261206, U5 (NFR3.42, NFR1.53).
  cards: "Não foi possível carregar os cartões.",
  // Intent 261206, U6 (F8, NFR1.62).
  savings: SAVINGS_TEXTS.blockError,
  // Intent 261206, U7 (F9, NFR1.70).
  benefits: BENEFITS_TEXTS.blockError,
  // Intent 261220 (FR5.1).
  firstSteps: "Não foi possível carregar os primeiros passos.",
} as const;

function failureDetail(result: { correlationId?: string }): string | undefined {
  return result.correlationId ? `Código: ${result.correlationId}` : undefined;
}

/**
 * A defect of the balance read (already logged with the request's code by the use case, NFR7.19)
 * as the failure of the block. Next's own signals (a redirect, the end of a prerender) go on.
 */
function balanceDefect(error: unknown): null {
  unstable_rethrow(error);
  return null;
}

/**
 * F4.3, BR5.7: the balance, with [Entradas do mês] on the panel's month. Intent 261214 (FR6.1,
 * NFR1.40): the page renders it outside a Suspense, in the first part of the response, so a defect
 * never throws out of it (it would take the whole panel to error.tsx): it shows the block's notice,
 * as the other blocks do through their boundary (F4.2, NFR3.32).
 */
export async function BalanceBlock({ session, month, options }: BlockProps) {
  const [block, entries] = await Promise.all([
    loadBalanceBlock(session, month, options).catch(balanceDefect),
    // R4 of the month, for [Entradas do mês]; without it the button goes to Perfil > Rendimentos.
    loadMonthEntries(session, month).catch(() => null),
  ]);
  if (!block?.ok) {
    return <PersonBalanceCard data={{ state: "error", detail: failureDetail(options) }} />;
  }
  const data = block.value;
  if (data.state !== "balance") return <PersonBalanceCard data={data} />;
  return (
    <PersonBalanceCard
      data={{
        state: "balance",
        balance: data.balance,
        organizerNames: data.organizerNames,
        totalWealthCents: data.totalWealthCents,
      }}
      incomeAction={
        entries?.ok ? (
          <PanelIncomeEntries
            entries={entries.value}
            saveMonthAction={saveMonthIncomeAction}
            addOneOffAction={addOneOffAction}
            removeOneOffAction={removeOneOffAction}
          />
        ) : (
          <Link
            href={`/perfil/rendimentos?mes=${month}`}
            data-testid="balance-income-open"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            Entradas do mês
          </Link>
        )
      }
    />
  );
}

/** BR6.6: "100 ou mais" once a list reached its 100 items. */
function countText(count: number, one: string, many: string): string {
  if (count >= 100) return `100 ou mais ${many}`;
  return count === 1 ? `1 ${one}` : `${count} ${many}`;
}

/** BR6.4, BR6.6: the counts of the Pendências in text. */
export function pendingCountLines(counts: {
  toConfirm: number;
  refused: number;
  waiting: number;
  /** Intent 261206, U5 (F5): the card invitations she received. */
  cardInvites?: number;
}): string[] {
  const lines: string[] = [];
  if (counts.toConfirm > 0) {
    lines.push(
      countText(counts.toConfirm, "gasto para você confirmar", "gastos para você confirmar"),
    );
  }
  if (counts.refused > 0) {
    lines.push(
      countText(
        counts.refused,
        "gasto recusado espera sua decisão",
        "gastos recusados esperam sua decisão",
      ),
    );
  }
  if (counts.waiting > 0) {
    lines.push(countText(counts.waiting, "Divisão espera algo seu", "Divisões esperam algo seu"));
  }
  if (counts.cardInvites && counts.cardInvites > 0) {
    lines.push(countText(counts.cardInvites, "convite para um cartão", "convites para cartões"));
  }
  return lines;
}

/**
 * Intent 261206, U5 (F1, NFR1.48, NFR1.53, NFR3.42): the block "Cartões", her cards and the ones
 * shared with her, not archived, with the invoice of the current month, in one read. Only when
 * there is a card; its own Suspense and BlockErrorBoundary keep the panel going without it.
 */
export async function CardsBlock({ session }: Pick<BlockProps, "session">) {
  const cards = await loadCardListFor(session);
  if (!cards.ok) {
    return <BlockError message={BLOCK_MESSAGES.cards} testId="block-error-cards" />;
  }
  const active = cards.value.filter((card) => !card.archived);
  if (active.length === 0) return null;
  return (
    <BlockSection id="panel-cards" title="Cartões">
      {/* The list brings its own card and side space: out to the edges of the block. */}
      <div className="-mx-4 -my-2">
        <CardList cards={active} testId="panel-card-list" />
      </div>
    </BlockSection>
  );
}

/**
 * Intent 261206, U6 (F8, BR2.4): "Investimentos", with "<n> caixinhas" and the total of the boxes
 * not archived, or the invitation when there is none; both lead to R13. One read (savings.list).
 */
export async function SavingsBlock({ session, options }: Pick<BlockProps, "session" | "options">) {
  const list = await loadSavingsListFor(session, options);
  if (!list.ok) {
    return <BlockError message={BLOCK_MESSAGES.savings} testId="block-error-savings" />;
  }
  const active = list.value.boxes.filter((box) => !box.archived);
  return (
    <BlockSection id="panel-savings" title="Investimentos">
      <div className="flex flex-col items-start gap-3" data-testid="panel-savings">
        {active.length === 0 ? (
          <p className="text-[15px] text-muted-foreground" data-testid="panel-savings-empty">
            {SAVINGS_TEXTS.empty}
          </p>
        ) : (
          <p className="flex w-full items-baseline justify-between gap-2 text-[15px]">
            <span data-testid="panel-savings-count">
              {active.length === 1 ? "1 caixinha" : `${active.length} caixinhas`}
            </span>
            <span className="font-semibold tabular-nums" data-testid="panel-savings-total">
              {formatBRL(list.value.totalCents)}
            </span>
          </p>
        )}
        <Link
          href="/investimentos"
          data-testid="panel-savings-open"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {active.length === 0 ? "Criar caixinha" : "Ver caixinhas"}
        </Link>
      </div>
    </BlockSection>
  );
}

/**
 * Intent 261206, U7 (F9; BR1.8, NFR1.70): "VR/VA", with the name and the balance up to today of
 * each benefit not archived, the negative one with the sign, "(negativo)" and the highlight
 * (BR1.4), or the invitation when there is none; both lead to R14. One read (benefits.list).
 */
export async function BenefitsBlock({ session, options }: Pick<BlockProps, "session" | "options">) {
  const list = await loadBenefitsFor(session, options);
  if (!list.ok) {
    return <BlockError message={BLOCK_MESSAGES.benefits} testId="block-error-benefits" />;
  }
  const active = list.value.filter((benefit) => !benefit.archived);
  return (
    <BlockSection id="panel-benefits" title={BENEFITS_TEXTS.title}>
      <div className="flex flex-col items-start gap-3" data-testid="panel-benefits">
        {active.length === 0 ? (
          <p className="text-[15px] text-muted-foreground" data-testid="panel-benefits-empty">
            {BENEFITS_TEXTS.empty}
          </p>
        ) : (
          <ul className="flex w-full flex-col gap-1">
            {active.map((benefit) => (
              <li
                key={benefit.benefitId}
                className="flex items-baseline justify-between gap-2 text-[15px]"
                data-testid={`panel-benefit-${benefit.kind}`}
              >
                <span className="min-w-0 break-words">{benefit.name}</span>
                <span
                  className={`tabular-nums ${benefit.balanceCents < 0 ? "font-semibold text-destructive" : "font-semibold"}`}
                  data-testid={`panel-benefit-balance-${benefit.kind}`}
                >
                  {signedAmount(benefit.balanceCents)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <Link
          href="/vr-va"
          data-testid="panel-benefits-open"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          {active.length === 0 ? BENEFITS_TEXTS.create : "Ver VR/VA"}
        </Link>
      </div>
    </BlockSection>
  );
}

/** Intent 261220 (FR5.1 to FR5.6): "Primeiros passos", while one is missing and not dismissed. */
export async function FirstStepsBlock({
  session,
  options,
}: Omit<BlockProps, "month" | "currentMonth">) {
  const block = await loadFirstStepsBlock(session, options);
  if (!block.ok) {
    return (
      <BlockError
        message={BLOCK_MESSAGES.firstSteps}
        detail={failureDetail(options)}
        testId="block-error-first-steps"
      />
    );
  }
  if (!block.value) return null;
  return (
    <PanelFirstSteps
      view={block.value}
      switchAction={switchOrganizerAction}
      dismissAction={dismissFirstStepsAction}
    />
  );
}

/** F4.4 (BR6.6): only when something is pending. */
export async function PendingBlock({ session, options }: BlockProps) {
  const counts = await loadPendingBlock(session, options);
  if (!counts.ok) {
    return (
      <BlockError
        message={BLOCK_MESSAGES.pending}
        detail={failureDetail(options)}
        testId="block-error-pending"
      />
    );
  }
  const lines = pendingCountLines(counts.value);
  if (lines.length === 0) return null;
  return (
    <section
      aria-labelledby="panel-pending"
      data-testid="panel-pending"
      className="mt-4 rounded-card bg-secondary p-4 text-secondary-foreground"
    >
      <h2 id="panel-pending" className="type-section">
        Pendências
      </h2>
      <ul className="flex flex-col gap-1 pt-2 text-sm">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <Link
        href="/pendencias"
        data-testid="panel-pending-open"
        className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-3`}
      >
        Ver pendências
      </Link>
    </section>
  );
}

/** Intent 261214 (FR6.2): each block is a card, with its title in the hand-lettered font. */
const BLOCK_CARD = "mt-4 rounded-card bg-card p-4";

export function BlockSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className={BLOCK_CARD} data-testid={id}>
      <h2 id={id} className="pb-3 type-section">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** A block that shows only once it is read, while it loads: the same card, without a title. */
export function BlockLoading() {
  return (
    <div className={BLOCK_CARD}>
      <LoadingRows rows={1} />
    </div>
  );
}

/** F4.5 (BR5.2). */
export async function OrganizersBlock({ session, month, currentMonth, options }: BlockProps) {
  const block = await loadOrganizersBlock(session, month, options);
  if (!block.ok) {
    return (
      <BlockError
        message={BLOCK_MESSAGES.organizers}
        detail={failureDetail(options)}
        testId="block-error-organizers"
      />
    );
  }
  return (
    <PanelOrganizers
      rows={block.value.rows}
      totalCents={block.value.totalCents}
      month={month}
      currentMonth={currentMonth}
      switchAction={switchOrganizerAction}
    />
  );
}

/** Integer percents of the rows, adding up to 100 by the largest remainder (CategoryBars). */
export function percentsOf(cents: readonly number[]): number[] {
  const total = cents.reduce((sum, c) => sum + c, 0);
  if (total <= 0) return cents.map(() => 0);
  const exact = cents.map((c) => {
    const scaled = c * 100;
    const floor = Math.floor(scaled / total);
    return { floor, rest: scaled - floor * total };
  });
  let missing = 100 - exact.reduce((sum, e) => sum + e.floor, 0);
  const order = exact
    .map((e, index) => ({ index, rest: e.rest }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  const percents = exact.map((e) => e.floor);
  for (const { index } of order) {
    if (missing <= 0) break;
    percents[index] = (percents[index] ?? 0) + 1;
    missing -= 1;
  }
  return percents;
}

/** BR5.3, BR3.7: the bars of "Gastos por categoria", the "Divisão congelada" row last. */
export function categoryBarsOf(rows: readonly JoinedCategory[]): CategoryBar[] {
  const shown = rows.filter((row) => row.myShareCents > 0);
  const percents = percentsOf(shown.map((row) => row.myShareCents));
  return shown.map((row, index) => ({
    categoryId:
      row.kind === "category"
        ? row.key
        : row.kind === "left"
          ? `left:${row.organizerId}`
          : "frozen",
    name:
      row.kind === "category"
        ? row.name
        : row.kind === "left"
          ? `${LEFT_LINE} (você saiu)`
          : FROZEN_LINE,
    totalCents: row.myShareCents,
    percent: percents[index] ?? 0,
  }));
}

/** F4.6 (BR5.3). */
export async function CategoriesBlock({ session, month, options }: BlockProps) {
  const block = await loadCategoriesBlock(session, month, options);
  if (!block.ok) {
    return (
      <BlockError
        message={BLOCK_MESSAGES.categories}
        detail={failureDetail(options)}
        testId="block-error-categories"
      />
    );
  }
  const bars = categoryBarsOf(block.value);
  // Intent 261214, U3 (FR3.3): the kitten never goes in a block with amounts.
  if (bars.length === 0) {
    return <EmptyState mascot={false}>Nenhum gasto em {monthWord(month)}</EmptyState>;
  }
  return <PanelCategories bars={bars} />;
}

const PANEL_LINES = 5;

/** F4.7 (BR5.4): the 5 most recent and [Ver todos]. */
export async function ExpensesBlock({
  session,
  month,
  currentMonth,
  options,
  today,
}: BlockProps & {
  today: string;
}) {
  const lines = await loadMonthExpensesFor(session, month, options);
  if (!lines.ok) {
    return (
      <BlockError
        message={BLOCK_MESSAGES.expenses}
        detail={failureDetail(options)}
        testId="block-error-expenses"
      />
    );
  }
  if (lines.value.length === 0) {
    return <EmptyState mascot={false}>Nenhum gasto em {monthWord(month)}</EmptyState>;
  }
  return (
    <>
      <ExpenseLines
        lines={lines.value.slice(0, PANEL_LINES)}
        today={today}
        testId="panel-lines"
        inBlock
      />
      <Link
        href={panelHref(month, currentMonth, "/painel/gastos")}
        data-testid="panel-lines-all"
        className={`${buttonVariants({ variant: "ghost", size: "sm" })} mt-2`}
      >
        Ver todos
      </Link>
    </>
  );
}
