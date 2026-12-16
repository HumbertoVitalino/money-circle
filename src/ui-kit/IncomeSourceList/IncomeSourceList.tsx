"use client";

// IncomeSourceList (intent 261206, U1: "Como você recebe" of R3, F1–F5). The person's open
// sources with their default amount, "desde [mês]" and, when an end is already set, "até
// [mês]"; the total of the current month (BR1.9); [+ Adicionar fonte]; the menu [...] of each
// source ("Mudar valor a partir deste mês", "Encerrar a partir de um mês", "Excluir fonte"); and
// the ended sources in the collapsed section "Encerradas", with the month of the end. Every state
// is said in text, never only by color. Intent 261214, U4 (FR6.1, FR6.2, FR7.1): "Adicionar fonte"
// is the apricot action of the screen, and the action of the empty list, with the kitten asleep.
import { Collapsible, DropdownMenu } from "radix-ui";
import { useRef } from "react";
import type { IncomeSourceV1 } from "@/personal-income/contracts/personal-income-port.v1";
import type { MonthRef } from "@/shared-kernel/month-ref";
import { formatBRL } from "@/shared-kernel/format-brl";
import { Button } from "@/ui-kit/Button/Button";
import { Icon } from "@/ui-kit/Icon/Icon";
import { longMonth, shortMonth } from "@/ui-kit/IncomeSourceForm/IncomeSourceForm";
import { EMPTY_TITLE, EmptyState } from "@/ui-kit/States/States";
import { useMovedActionFocus } from "@/ui-kit/States/use-moved-action-focus";

export type IncomeSourceAction = "change" | "end" | "delete";

export interface IncomeSourceListProps {
  month: MonthRef;
  open: readonly IncomeSourceV1[];
  ended: readonly IncomeSourceV1[];
  monthTotalCents: number;
  /** The id of the source with an action on the way, if any. */
  busyId?: string | null;
  onAdd: () => void;
  /** `opener` is the focus key of the button that opened it, to give the focus back. */
  onAction: (action: IncomeSourceAction, source: IncomeSourceV1, opener: string) => void;
}

/** Under "Nada por aqui ainda." (intent 261214, U4, FR7.2). */
export const EMPTY_TEXT =
  "Que tal adicionar o que entra todo mês? Pode ser um salário, por exemplo.";

const ROW = "flex min-h-14 items-center gap-3 border-b border-border py-2 last:border-b-0";
const MENU_ITEM =
  "flex min-h-11 cursor-pointer items-center rounded-md px-3 text-base outline-none data-highlighted:bg-muted data-highlighted:text-foreground";

export function IncomeSourceList(props: IncomeSourceListProps) {
  const { month, open, ended, monthTotalCents, busyId, onAdd, onAction } = props;
  // The dialog takes the focus; the menu must not take it back when it closes.
  const openingDialog = useRef(false);
  const empty = open.length === 0;
  const addRef = useMovedActionFocus(empty);

  function menu(source: IncomeSourceV1, actions: readonly IncomeSourceAction[]) {
    const opener = `actions:${source.sourceId}`;
    const label: Record<IncomeSourceAction, string> = {
      change: "Mudar valor a partir deste mês",
      end: "Encerrar a partir de um mês",
      delete: "Excluir fonte",
    };
    return (
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger
          data-focus-key={opener}
          aria-label={`Ações de ${source.name}`}
          aria-disabled={busyId === source.sourceId || undefined}
          data-testid={`income-source-actions-${source.name}`}
          className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        >
          <Icon name="options" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            onCloseAutoFocus={(event) => {
              if (openingDialog.current) event.preventDefault();
              openingDialog.current = false;
            }}
            className="z-(--layer-bar) min-w-56 rounded-field border border-border bg-popover p-1 text-popover-foreground"
          >
            {actions.map((action) => (
              <DropdownMenu.Item
                key={action}
                className={MENU_ITEM}
                data-testid={`income-source-menu-${action}`}
                onSelect={() => {
                  openingDialog.current = true;
                  onAction(action, source, opener);
                }}
              >
                {label[action]}
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    );
  }

  const addSource = (
    <Button
      ref={addRef}
      data-focus-key="add"
      variant="accent"
      size="lg"
      block={!empty}
      className={empty ? undefined : "mt-4"}
      data-testid="add-income-source"
      onClick={onAdd}
    >
      <Icon name="plus" />
      Adicionar fonte
    </Button>
  );

  return (
    <section aria-labelledby="income-sources-title" data-testid="income-sources">
      <h2 id="income-sources-title" data-testid="income-sources-title" className="type-section">
        Como você recebe
      </h2>

      {empty ? (
        <div data-testid="income-sources-empty">
          <EmptyState title={EMPTY_TITLE} action={addSource}>
            {EMPTY_TEXT}
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-2 rounded-card bg-card px-4" data-testid="income-sources-open">
          {open.map((source) => (
            <li
              key={source.sourceId}
              className={ROW}
              data-testid={`income-source-row-${source.name}`}
            >
              <div className="min-w-0 flex-1">
                <p className="type-body break-words">{source.name}</p>
                <p className="type-caption text-muted-foreground">
                  desde {shortMonth(source.startMonth)}
                  {source.endMonth ? ` · até ${shortMonth(source.endMonth)}` : null}
                </p>
              </div>
              <span className="text-base font-bold whitespace-nowrap tabular-nums">
                {formatBRL(source.currentDefaultCents)}
              </span>
              {menu(source, ["change", "end", "delete"])}
            </li>
          ))}
        </ul>
      )}

      {empty ? null : addSource}

      <p
        className="mt-4 flex flex-wrap items-center justify-between gap-x-3 rounded-card bg-card-hero px-4 py-3 type-body"
        data-testid="income-sources-total"
      >
        <span>Total em {longMonth(month)}</span>
        <span className="font-bold whitespace-nowrap tabular-nums">
          {formatBRL(monthTotalCents)}
        </span>
      </p>

      {ended.length > 0 ? (
        <Collapsible.Root className="mt-4">
          <Collapsible.Trigger
            data-focus-key="ended"
            data-testid="income-sources-ended"
            className="group flex min-h-11 w-full items-center justify-between rounded-full px-4 type-label text-muted-foreground hover:bg-muted"
          >
            Encerradas ({ended.length})
            <Icon
              name="expand"
              className="size-4 group-data-[state=open]:rotate-180 motion-safe:transition-transform"
            />
          </Collapsible.Trigger>
          <Collapsible.Content>
            <ul className="mt-2 rounded-card bg-card px-4">
              {ended.map((source) => (
                <li
                  key={source.sourceId}
                  className={ROW}
                  data-testid={`income-source-ended-${source.name}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="type-body break-words text-muted-foreground">{source.name}</p>
                    <p className="type-caption text-muted-foreground">
                      desde {shortMonth(source.startMonth)} · encerrada, contou até{" "}
                      {shortMonth(source.endMonth ?? source.startMonth)}
                    </p>
                  </div>
                  <span className="text-base whitespace-nowrap tabular-nums text-muted-foreground">
                    {formatBRL(source.currentDefaultCents)}
                  </span>
                  {menu(source, ["end", "delete"])}
                </li>
              ))}
            </ul>
          </Collapsible.Content>
        </Collapsible.Root>
      ) : null}
    </section>
  );
}
