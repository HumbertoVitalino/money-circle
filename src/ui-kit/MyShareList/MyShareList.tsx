"use client";

// MyShareList (intent 261206, U4; R1 "Gastos por organizador", F4.5, BR5.2): one line per
// organizer of the month with "minha parte", from the largest part to the smallest and then by
// name, and the line "Soma", which repeats her part of the month's expenses of the balance. The 5
// first, then [Ver todos]. Each active organizer opens on the same month (R8); an organizer she
// left is a line of its own, never named and never opened (BR3.3). "parcial" is written in text.
import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { formatBRL } from "@/shared-kernel/format-brl";
import { Button } from "@/ui-kit/Button/Button";

export interface MyShareRow {
  organizerId: string;
  /** Null for an organizer she left. */
  name: string | null;
  myShareCents: number;
  left: boolean;
  partial: boolean;
}

export interface MyShareListProps {
  rows: readonly MyShareRow[];
  /** BR5.2: her part of the month's expenses. */
  totalCents: number;
  /** Opens the organizer; resolves with a message when it could not. */
  onOpen?: (organizerId: string) => Promise<string | null>;
}

export const LEFT_ORGANIZER_NAME = "Organizador que você deixou";
const VISIBLE = 5;

/** BR5.2: the largest part first, then by name. */
export function orderShareRows(rows: readonly MyShareRow[]): MyShareRow[] {
  return [...rows].sort(
    (a, b) =>
      b.myShareCents - a.myShareCents ||
      (a.name ?? LEFT_ORGANIZER_NAME).localeCompare(b.name ?? LEFT_ORGANIZER_NAME, "pt-BR"),
  );
}

export function MyShareList({ rows, totalCents, onOpen }: MyShareListProps) {
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ordered = orderShareRows(rows);
  const shown = all ? ordered : ordered.slice(0, VISIBLE);

  async function open(organizerId: string) {
    if (!onOpen || busy) return;
    setBusy(organizerId);
    setError(null);
    try {
      const problem = await onOpen(organizerId);
      if (problem) setError(problem);
    } catch {
      setError("Algo deu errado. Tente de novo.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div data-testid="my-share-list">
      <ul className="flex flex-col">
        {shown.map((row) => {
          const name = row.name ?? LEFT_ORGANIZER_NAME;
          const amount = formatBRL(row.myShareCents);
          // The accessible name of the button is its own text (WCAG 2.5.3: what is seen is
          // what is heard), with spaces between the parts and "Abrir organizador" for the
          // screen reader only.
          const text = (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] leading-[22px]">
                  {name}
                  {row.left ? " (você saiu)" : ""}
                </span>{" "}
                <span className="block text-xs leading-4 text-muted-foreground">
                  minha parte{row.partial ? " (parcial)" : ""}
                </span>
              </span>{" "}
              <span className="shrink-0 text-[15px] font-semibold whitespace-nowrap tabular-nums">
                {amount}
              </span>
            </>
          );
          return (
            <li
              key={row.organizerId}
              className="border-b border-border last:border-b-0"
              data-testid="my-share-row"
            >
              {row.left || !onOpen ? (
                <div className="flex items-center gap-3 py-3">{text}</div>
              ) : (
                <button
                  type="button"
                  disabled={busy !== null}
                  data-testid={`my-share-open-${row.name}`}
                  onClick={() => void open(row.organizerId)}
                  className="-mx-2 flex w-[calc(100%+16px)] items-center gap-3 rounded-md px-2 py-3 text-left outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
                >
                  {text} <span className="sr-only">Abrir organizador</span>
                  <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <p
        className="flex items-baseline justify-between gap-4 border-t border-border pt-3 text-[15px] font-semibold"
        data-testid="my-share-total"
      >
        <span>Soma</span>
        <span className="tabular-nums">{formatBRL(totalCents)}</span>
      </p>
      {error ? (
        <p role="alert" className="pt-2 text-sm font-medium text-destructive">
          {error}
        </p>
      ) : null}
      {ordered.length > VISIBLE ? (
        <Button
          variant="ghost"
          size="sm"
          className="mt-2"
          aria-expanded={all}
          data-testid="my-share-toggle"
          onClick={() => setAll((value) => !value)}
        >
          {all ? "Ver menos" : "Ver todos"}
        </Button>
      ) : null}
    </div>
  );
}
