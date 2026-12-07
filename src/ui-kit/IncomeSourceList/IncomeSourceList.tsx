"use client";

// IncomeSourceList (intent 261206, U1: "Como você recebe" of R3, F1–F5). The person's open
// sources with their default amount, "desde [mês]" and, when an end is already set, "até
// [mês]"; the total of the current month (BR1.9); [+ Adicionar fonte]; the menu [...] of each
// source ("Mudar valor a partir deste mês", "Encerrar a partir de um mês", "Excluir fonte"); and
// the ended sources in the collapsed section "Encerradas", with the month of the end. Every state
// is said in text, never only by color.
import { ChevronDown, Ellipsis, Plus } from "lucide-react";
import { Collapsible, DropdownMenu } from "radix-ui";
import { useRef } from "react";
import type { IncomeSourceV1 } from "@/personal-income/contracts/personal-income-port.v1";
import type { MonthRef } from "@/shared-kernel/month-ref";
import { formatBRL } from "@/shared-kernel/format-brl";
import { Button } from "@/ui-kit/Button/Button";
import { longMonth, shortMonth } from "@/ui-kit/IncomeSourceForm/IncomeSourceForm";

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

export const EMPTY_TEXT = "Adicione cada dinheiro que entra todo mês, como um salário.";

const ROW = "flex min-h-14 items-center gap-3 border-b border-border py-2 last:border-b-0";
const MENU_ITEM =
  "cursor-pointer rounded-sm px-3 py-2 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground";

export function IncomeSourceList(props: IncomeSourceListProps) {
  const { month, open, ended, monthTotalCents, busyId, onAdd, onAction } = props;
  // The dialog takes the focus; the menu must not take it back when it closes.
  const openingDialog = useRef(false);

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
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent"
        >
          <Ellipsis aria-hidden="true" className="size-5" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            onCloseAutoFocus={(event) => {
              if (openingDialog.current) event.preventDefault();
              openingDialog.current = false;
            }}
            className="z-30 min-w-56 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-card"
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

  return (
    <section aria-labelledby="income-sources-title" data-testid="income-sources" className="mb-8">
      <h2
        id="income-sources-title"
        data-testid="income-sources-title"
        className="mb-2 text-lg leading-[26px] font-semibold"
      >
        Como você recebe
      </h2>

      {open.length === 0 ? (
        <p className="mb-4 text-[15px] text-muted-foreground" data-testid="income-sources-empty">
          {EMPTY_TEXT}
        </p>
      ) : (
        <ul className="rounded-lg bg-card px-4" data-testid="income-sources-open">
          {open.map((source) => (
            <li
              key={source.sourceId}
              className={ROW}
              data-testid={`income-source-row-${source.name}`}
            >
              <div className="min-w-0 flex-1">
                <p className="text-[15px] break-words">{source.name}</p>
                <p className="text-xs text-muted-foreground">
                  desde {shortMonth(source.startMonth)}
                  {source.endMonth ? ` · até ${shortMonth(source.endMonth)}` : null}
                </p>
              </div>
              <span className="text-[15px] font-medium tabular-nums">
                {formatBRL(source.currentDefaultCents)}
              </span>
              {menu(source, ["change", "end", "delete"])}
            </li>
          ))}
        </ul>
      )}

      <Button
        data-focus-key="add"
        block
        variant={open.length === 0 ? "primary" : "outline"}
        className="mt-4"
        data-testid="add-income-source"
        onClick={onAdd}
      >
        <Plus aria-hidden="true" />
        Adicionar fonte
      </Button>

      <p
        className="mt-4 flex items-center justify-between rounded-lg bg-card px-4 py-3 text-[15px]"
        data-testid="income-sources-total"
      >
        <span>Total em {longMonth(month)}</span>
        <span className="font-semibold tabular-nums">{formatBRL(monthTotalCents)}</span>
      </p>

      {ended.length > 0 ? (
        <Collapsible.Root className="mt-4">
          <Collapsible.Trigger
            data-focus-key="ended"
            data-testid="income-sources-ended"
            className="group flex min-h-10 w-full items-center justify-between rounded-md px-1 text-sm font-medium text-muted-foreground hover:bg-accent"
          >
            Encerradas ({ended.length})
            <ChevronDown
              aria-hidden="true"
              className="size-4 group-data-[state=open]:rotate-180 motion-safe:transition-transform"
            />
          </Collapsible.Trigger>
          <Collapsible.Content>
            <ul className="rounded-lg bg-card px-4">
              {ended.map((source) => (
                <li
                  key={source.sourceId}
                  className={ROW}
                  data-testid={`income-source-ended-${source.name}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[15px] break-words text-muted-foreground">{source.name}</p>
                    <p className="text-xs text-muted-foreground">
                      desde {shortMonth(source.startMonth)} · encerrada, contou até{" "}
                      {shortMonth(source.endMonth ?? source.startMonth)}
                    </p>
                  </div>
                  <span className="text-[15px] tabular-nums text-muted-foreground">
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
