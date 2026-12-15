"use client";

// Resumo (T7, F2, F3): the switcher and Perfil at the top, the tabs, the month navigation, the
// BalanceCard of the month, "Por categoria" and "Por mês, últimos 6". The month changes on the
// spot through the summary action, with four states (functional-spec "Estados"): loading,
// with data, "Sem gastos neste mês." and the failure with "Tentar de novo", which reads again
// (NFR9.22). The chosen month stays in the address as "?mes=YYYY-MM" (BR19.6). Intent 261206, U4
// (R8, BR7.1 to BR7.4): the top shows only "Saídas do mês", "Minha parte" in a shared organizer
// and what stayed out of the total; "< Painel" goes back to the panel. Intent 261209 (FR3.1,
// FR3.7): ">" goes on to future months up to the last one the server read (`lastMonth`), with the
// mark "Futuro".
import { User } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useCallback, useRef, useState } from "react";
import type { SummaryData } from "@/app/_server/overview-use-cases";
import { BalanceCard } from "@/ui-kit/BalanceCard/BalanceCard";
import { CategoryBars } from "@/ui-kit/CategoryBars/CategoryBars";
import { MonthlyBars } from "@/ui-kit/MonthlyBars/MonthlyBars";
import { MonthNav } from "@/ui-kit/MonthNav/MonthNav";
import { OrganizerTabs } from "@/ui-kit/OrganizerTabs/OrganizerTabs";
import { EmptyState, ErrorState, LoadingRows } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import type { ActionResult } from "../app-handlers";
import { PanelLink } from "../PanelLink";
import { APP_MESSAGES } from "../messages";

export type MonthOverviewAction = (input: { month: string }) => Promise<ActionResult<SummaryData>>;

export interface SummaryScreenProps {
  initial: SummaryData;
  switcher?: ReactNode;
  loadMonth: MonthOverviewAction;
}

type Status = "ready" | "loading" | "error" | "not_found";

/** The address of a month: the current month has no "?mes" (BR19.6). */
export function summaryHref(month: string, currentMonth: string): string {
  return month === currentMonth ? "/resumo" : `/resumo?mes=${month}`;
}

export function SummaryScreen({ initial, switcher, loadMonth }: SummaryScreenProps) {
  const [data, setData] = useState(initial);
  const [month, setMonth] = useState(initial.month);
  const [status, setStatus] = useState<Status>("ready");
  const request = useRef(0);
  const { organizer, currentMonth } = initial;

  const load = useCallback(
    async (target: string) => {
      const ticket = ++request.current;
      setMonth(target);
      setStatus("loading");
      try {
        const result = await loadMonth({ month: target });
        if (ticket !== request.current) return;
        if (result.ok) {
          setData(result.value);
          setStatus("ready");
        } else {
          setStatus(result.kind === "not_found" ? "not_found" : "error");
        }
      } catch {
        if (ticket === request.current) setStatus("error");
      }
    },
    [loadMonth],
  );

  function navigate(target: string) {
    window.history.pushState(null, "", summaryHref(target, currentMonth));
    void load(target);
  }

  return (
    <>
      <PanelLink />
      <header className="flex items-center justify-between gap-4 pt-2">
        {switcher ?? (
          <h1 className="min-w-0 type-title break-words" data-testid="organizer-name">
            {organizer.name}
          </h1>
        )}
        <div className="flex shrink-0 items-center gap-1">
          <ThemeToggle />
          <Link
            href="/perfil"
            aria-label="Perfil"
            data-testid="profile-link"
            className="flex size-11 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <User aria-hidden="true" className="size-5" />
          </Link>
        </div>
      </header>

      <OrganizerTabs
        current="summary"
        organizerKind={organizer.kind}
        activeMemberCount={organizer.activeMemberCount}
        month={month !== currentMonth ? month : null}
      />

      <main className="flex-1 pb-12" data-testid="summary">
        <MonthNav
          month={month}
          currentMonth={currentMonth}
          lastMonth={data.lastMonth}
          onChange={navigate}
        />
        <SummaryBody status={status} data={data} onRetry={() => void load(month)} />
      </main>
    </>
  );
}

function SummaryBody({
  status,
  data,
  onRetry,
}: {
  status: Status;
  data: SummaryData;
  onRetry: () => void;
}) {
  if (status === "loading") {
    return (
      <div className="pt-6">
        <LoadingRows rows={3} />
      </div>
    );
  }
  if (status === "error") return <ErrorState onRetry={onRetry} />;
  if (status === "not_found") return <EmptyState>{APP_MESSAGES.notFound}</EmptyState>;
  const { summary, categories, months } = data.overview;
  return (
    <>
      <BalanceCard
        month={summary.month}
        expenseCents={data.top?.expenseCents ?? summary.expenseCents}
        outsideTotalCents={data.top?.outsideTotalCents ?? 0}
        myShare={data.top?.myShare ?? null}
      />
      <section aria-labelledby="summary-categories" className="pt-8">
        <h3 id="summary-categories" className="pb-3 text-base font-semibold">
          Por categoria
        </h3>
        <CategoryBars bars={categories} />
      </section>
      {months.length > 0 ? (
        <section aria-labelledby="summary-months" className="pt-8">
          <h3 id="summary-months" className="pb-3 text-base font-semibold">
            Por mês, últimos 6
          </h3>
          <MonthlyBars points={months} />
        </section>
      ) : null}
    </>
  );
}
