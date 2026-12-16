"use client";

// Client parts of the panel (intent 261206, U4; R1, F4): the month navigation, which moves every
// block to the month chosen (BR5.6: never a future month, "?mes=YYYY-MM"), the organizer lines,
// which open the organizer on the same month (R8, F4.5), and "Gastos por categoria" with its 5
// largest and [Ver todas] (BR5.3).
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { type CategoryBar, CategoryBars } from "@/ui-kit/CategoryBars/CategoryBars";
import { Button } from "@/ui-kit/Button/Button";
import { MonthNav } from "@/ui-kit/MonthNav/MonthNav";
import { MyShareList, type MyShareRow } from "@/ui-kit/MyShareList/MyShareList";
import type { ActionResult } from "../app-handlers";
import { panelHref } from "./panel-month";

export function PanelMonthNav({ month, currentMonth }: { month: string; currentMonth: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div aria-busy={pending || undefined}>
      <MonthNav
        month={month}
        currentMonth={currentMonth}
        onChange={(next) => startTransition(() => router.push(panelHref(next, currentMonth)))}
      />
    </div>
  );
}

export type SwitchAction = (input: { organizerId: string }) => Promise<ActionResult<void>>;

/** Makes the organizer the current one and opens `path` on `month` (R8, BR6.3). */
export function useOpenOrganizer(switchAction: SwitchAction) {
  const router = useRouter();
  return async (organizerId: string, path: string): Promise<string | null> => {
    const result = await switchAction({ organizerId });
    if (!result.ok) {
      return result.correlationId
        ? `${result.message} Código: ${result.correlationId}`
        : result.message;
    }
    router.push(path);
    return null;
  };
}

export function PanelOrganizers({
  rows,
  totalCents,
  month,
  currentMonth,
  switchAction,
}: {
  rows: MyShareRow[];
  totalCents: number;
  month: string;
  currentMonth: string;
  switchAction: SwitchAction;
}) {
  const open = useOpenOrganizer(switchAction);
  return (
    <MyShareList
      rows={rows}
      totalCents={totalCents}
      onOpen={(organizerId) => open(organizerId, panelHref(month, currentMonth, "/inicio"))}
    />
  );
}

const VISIBLE_CATEGORIES = 5;

export function PanelCategories({ bars }: { bars: CategoryBar[] }) {
  const [all, setAll] = useState(false);
  return (
    <div>
      <CategoryBars bars={all ? bars : bars.slice(0, VISIBLE_CATEGORIES)} />
      {bars.length > VISIBLE_CATEGORIES ? (
        <Button
          variant="ghost"
          size="sm"
          className="mt-2"
          aria-expanded={all}
          data-testid="categories-toggle"
          onClick={() => setAll((value) => !value)}
        >
          {all ? "Ver menos" : "Ver todas"}
        </Button>
      ) : null}
    </div>
  );
}
