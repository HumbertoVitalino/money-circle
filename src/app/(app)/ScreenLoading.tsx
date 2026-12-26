// While a signed-in screen loads (intent 261214, U4; FR6.1): its real title and the theme button, and
// muted blocks in the shape of what comes: the pill of the organizer, the tabs, the month, the
// highlight card, the filters and the rows. Nothing pulses with "reduzir movimento".
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { LoadingRows } from "@/ui-kit/States/States";
import { ScreenHeader } from "./ScreenHeader";

function Block({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("block animate-pulse bg-muted motion-reduce:animate-none", className)}
    />
  );
}

export interface ScreenLoadingProps {
  title: string;
  /** The pill, the tabs and the month of the screens of an organizer. */
  organizer?: boolean;
  /** The filters of "Gastos do mês". */
  filters?: boolean;
  /** The highlight card of the screen. */
  card?: boolean;
  rows?: number;
  testId?: string;
  /** The BackLink of a screen that has one, so the title does not move when the screen arrives. */
  back?: ReactNode;
}

export function ScreenLoading({
  title,
  organizer = false,
  filters = false,
  card = false,
  rows = 3,
  testId,
  back,
}: ScreenLoadingProps) {
  return (
    <div data-testid={testId}>
      {back}
      <ScreenHeader title={title} underBackLink={Boolean(back)}>
        {organizer ? <Block className="mt-2 h-11 w-32 rounded-full" /> : null}
      </ScreenHeader>
      {organizer ? (
        <>
          <div className="mt-4 flex h-11 items-center gap-6 border-b border-border">
            <Block className="h-4 w-20 rounded-full" />
            <Block className="h-4 w-14 rounded-full" />
            <Block className="h-4 w-14 rounded-full" />
          </div>
          <div className="flex h-15 items-end justify-center pb-3">
            <Block className="h-5 w-36 rounded-full" />
          </div>
        </>
      ) : null}
      {filters ? (
        <div className="flex gap-3 pt-4">
          <Block className="h-17 flex-1 rounded-field" />
          <Block className="h-17 flex-1 rounded-field" />
        </div>
      ) : null}
      {card ? <Block className="mt-4 h-28 rounded-card" /> : null}
      <div className="mt-4 rounded-card bg-card px-4 py-1">
        <LoadingRows rows={rows} />
      </div>
    </div>
  );
}
