"use client";

// "Gastos de [mês]" (intent 261206, U4; R6, F7, BR5.4, BR5.5): every expense of the month with
// what counts for the person, filtered by organizer and by category (joined by name, BR5.3). The
// filters change the list and the footer, which says the filter applied ("Minha parte em Casa:
// R$ 1.720,00"). The lines come 50 at a time, most recent first. Work 261209-usability-quick-wins
// (FR2.4): the sticky footer stays above the bottom navigation bar (`--bottom-nav-offset`). Intent
// 261214, U4 (FR6.1, FR7.1): the footer is the highlight card, in sand, over the cards of each day;
// without lines, the kitten asleep and, with a filter, [Limpar filtros].
import { useMemo, useState } from "react";
import type { ExpenseLineView } from "@/app/_server/personal-balance-use-cases";
import { cn } from "@/lib/utils";
import { categoryKey } from "@/personal-balance/domain/category-key";
import { filterLines } from "@/personal-balance/domain/expense-lines";
import { formatBRL } from "@/shared-kernel/format-brl";
import { Button } from "@/ui-kit/Button/Button";
import { monthWord } from "@/ui-kit/PersonBalanceCard/balance-lines";
import { EMPTY_TITLE, EmptyState } from "@/ui-kit/States/States";
import { FIELD_CONTROL } from "@/ui-kit/TextField/TextField";
import { monthTitle } from "@/ui-kit/TransactionRow/group-by-day";
import { PanelLink } from "../../PanelLink";
import { ScreenHeader } from "../../ScreenHeader";
import { ExpenseLines } from "../ExpenseLines";
import { panelHref } from "../panel-month";

const PAGE = 50;
const SELECT = cn(FIELD_CONTROL, "w-full px-3");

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

/** Under "Nada por aqui ainda." (intent 261214, U4, FR7.2); `filter` is "Pessoal · Moradia" or "". */
export function emptyText(filter: string, word: string): string {
  return filter
    ? `Não achamos gastos de ${filter} em ${word}. Que tal ver todos?`
    : `Os gastos de ${word} aparecem aqui assim que forem registrados.`;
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
      <ScreenHeader title={`Gastos de ${word}`} underBackLink>
        <p className="sr-only">{monthTitle(month)}</p>
        <div className="flex gap-3 pt-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <label htmlFor="filter-organizer" className="type-label">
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
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <label htmlFor="filter-category" className="type-label">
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
      </ScreenHeader>

      <main aria-live="polite">
        {kept.length === 0 ? (
          <div data-testid="month-lines-empty">
            <EmptyState
              title={EMPTY_TITLE}
              action={
                filtering ? (
                  <Button variant="accent" size="lg" data-testid="filter-clear" onClick={clear}>
                    Limpar filtros
                  </Button>
                ) : null
              }
            >
              {emptyText(filterName, word)}
            </EmptyState>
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
        className="sticky bottom-[var(--bottom-nav-offset,0px)] mt-6 flex items-baseline justify-between gap-4 rounded-card bg-card-hero p-4"
      >
        <span className="text-sm text-muted-foreground">
          {footerLabel(organizerName, category || null)}
        </span>
        <span className="text-lg font-bold whitespace-nowrap tabular-nums">
          {formatBRL(footerCents)}
        </span>
      </footer>
    </>
  );
}
