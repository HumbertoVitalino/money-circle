"use client";

// "Gastos de [mês]" (intent 261206, U4; R6, F7, BR5.4, BR5.5): every expense of the month with
// what counts for the person, filtered by organizer and by category (joined by name, BR5.3). The
// filters change the list and the footer, which says the filter applied ("Minha parte em Casa:
// R$ 1.720,00"). The lines come 50 at a time, most recent first. Work 261209-usability-quick-wins
// (FR2.4): the sticky footer stays above the bottom navigation bar (`--bottom-nav-offset`).
import { useMemo, useState } from "react";
import type { ExpenseLineView } from "@/app/_server/personal-balance-use-cases";
import { categoryKey } from "@/personal-balance/domain/category-key";
import { filterLines } from "@/personal-balance/domain/expense-lines";
import { formatBRL } from "@/shared-kernel/format-brl";
import { Button } from "@/ui-kit/Button/Button";
import { monthWord } from "@/ui-kit/PersonBalanceCard/balance-lines";
import { EmptyState } from "@/ui-kit/States/States";
import { ThemeToggle } from "@/ui-kit/ThemeToggle/ThemeToggle";
import { monthTitle } from "@/ui-kit/TransactionRow/group-by-day";
import { PanelLink } from "../../PanelLink";
import { ExpenseLines } from "../ExpenseLines";
import { panelHref } from "../panel-month";

const PAGE = 50;
const SELECT =
  "h-11 w-full rounded-md border border-input bg-card px-3 text-[15px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** The organizers of the filter: the active ones with a line in the month, by name. */
export function organizerOptions(lines: readonly ExpenseLineView[]) {
  const byId = new Map<string, string>();
  for (const line of lines) if (line.organizerName) byId.set(line.organizerId, line.organizerName);
  return [...byId]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

/** The categories of the filter, one per key (BR5.3), by name. */
export function categoryOptions(lines: readonly ExpenseLineView[]) {
  const byKey = new Map<string, string>();
  for (const line of lines) {
    if (!line.categoryName) continue;
    const key = categoryKey(line.categoryName);
    if (!byKey.has(key)) byKey.set(key, line.categoryName);
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** BR5.5: the footer's label for the filter applied. */
export function footerLabel(organizer: string | null, category: string | null): string {
  const parts = [organizer, category].filter((p): p is string => p !== null);
  return parts.length === 0 ? "Minha parte nas saídas" : `Minha parte em ${parts.join(" · ")}`;
}

export function MonthExpensesScreen({
  lines,
  month,
  currentMonth,
  today,
}: {
  lines: ExpenseLineView[];
  month: string;
  currentMonth: string;
  today: string;
}) {
  const [organizerId, setOrganizerId] = useState("");
  const [category, setCategory] = useState("");
  const [shown, setShown] = useState(PAGE);
  const organizers = useMemo(() => organizerOptions(lines), [lines]);
  const categories = useMemo(() => categoryOptions(lines), [lines]);
  const names = useMemo(() => {
    const map = new Map<string, string>();
    for (const line of lines) {
      if (line.categoryId && line.categoryName) map.set(line.categoryId, line.categoryName);
    }
    return map;
  }, [lines]);

  const filtered = filterLines(
    lines,
    { organizerId: organizerId || undefined, categoryName: category || undefined },
    names,
  );
  // A sum that overflows cannot happen here: the server already summed every line (BR5.5).
  const kept = filtered.ok ? (filtered.value.lines as ExpenseLineView[]) : [];
  const footerCents = filtered.ok ? filtered.value.footerCents : 0;
  const organizerName = organizers.find((o) => o.id === organizerId)?.name ?? null;
  const filterName = [organizerName, category || null].filter(Boolean).join(" · ");
  const word = monthWord(month);
  const filtering = organizerId !== "" || category !== "";

  function clear() {
    setOrganizerId("");
    setCategory("");
    setShown(PAGE);
  }

  return (
    <>
      <PanelLink href={panelHref(month, currentMonth)} />
      <header className="pt-2">
        <div className="flex items-center justify-between gap-4">
          <h1 className="type-title">Gastos de {word}</h1>
          <ThemeToggle />
        </div>
        <p className="sr-only">{monthTitle(month)}</p>
        <div className="flex gap-3 pt-4">
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="filter-organizer" className="text-[13px] font-medium">
              Organizador
            </label>
            <select
              id="filter-organizer"
              data-testid="filter-organizer"
              value={organizerId}
              className={SELECT}
              onChange={(event) => {
                setOrganizerId(event.target.value);
                setShown(PAGE);
              }}
            >
              <option value="">Todos</option>
              {organizers.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor="filter-category" className="text-[13px] font-medium">
              Categoria
            </label>
            <select
              id="filter-category"
              data-testid="filter-category"
              value={category}
              className={SELECT}
              onChange={(event) => {
                setCategory(event.target.value);
                setShown(PAGE);
              }}
            >
              <option value="">Todas</option>
              {categories.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main className="pt-4" aria-live="polite">
        {kept.length === 0 ? (
          <div data-testid="month-lines-empty">
            <EmptyState>
              {filtering ? `Nenhum gasto de ${filterName} em ${word}` : `Nenhum gasto em ${word}`}
            </EmptyState>
            {filtering ? (
              <div className="flex justify-center">
                <Button variant="outline" size="sm" data-testid="filter-clear" onClick={clear}>
                  Limpar filtros
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <>
            <ExpenseLines lines={kept.slice(0, shown)} today={today} />
            {kept.length > shown ? (
              <Button
                variant="ghost"
                size="sm"
                className="mt-2"
                data-testid="month-lines-more"
                onClick={() => setShown((value) => value + PAGE)}
              >
                Ver mais
              </Button>
            ) : null}
          </>
        )}
      </main>

      <footer
        data-testid="month-lines-footer"
        className="sticky bottom-[var(--bottom-nav-offset,0px)] mt-6 flex items-baseline justify-between gap-4 rounded-lg bg-card p-4 shadow-card"
      >
        <span className="text-sm text-muted-foreground">
          {footerLabel(organizerName, category || null)}
        </span>
        <span className="text-base font-semibold whitespace-nowrap tabular-nums">
          {formatBRL(footerCents)}
        </span>
      </footer>
    </>
  );
}
