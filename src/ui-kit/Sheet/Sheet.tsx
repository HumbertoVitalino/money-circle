"use client";

// Sheet (intent 261214, U3; FR6.5, FR9.1; interaction-spec.md "Sheet"): the one sheet of the app,
// in place of the copies of the same classes in each screen (the screens move to it in U4). On a
// phone it is a sheet at the foot of the screen, with a handle and 28 px corners on top; from 768 px
// it is a dialog in the middle, up to 480 px wide. It rises in 240 ms and goes down in 180 ms
// (`motion-sheet`, src/app/globals.css), nothing moves with "reduzir movimento", and its content
// scrolls inside it, never past the visible area, with the main action fixed at the foot.
// Radix gives the dialog role, the title as its name, Esc and a tap outside to close, and keeps the
// focus inside. The focus goes to the first field when it opens (to "Fechar" when it has none) and
// back to whoever opened it when it closes. A sheet opened from inside another one says so with
// `stackLevel`, and the component computes its layer from `--layer-sheet` (src/ui-kit/tokens.css).
// Intent 261215 (FR1.1 to FR1.5): on a phone the foot of the sheet sits right above the keyboard
// (`sheet-fit`, src/app/globals.css, with `--keyboard-inset` from src/ui-kit/ViewportFit), and the
// body is its only scrolling box, so the scroll never escapes to the page. FR2.1, FR2.2: with
// `initialFocus="sheet"` the focus goes to the dialog itself (announced by its title) and no field
// takes it, so the phone's keyboard stays closed; the other sheets keep the first field.
import { Dialog } from "radix-ui";
import { type ReactNode, useRef } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/ui-kit/Button/Button";
import { Icon } from "@/ui-kit/Icon/Icon";

export type SheetStackLevel = 0 | 1 | 2;

/**
 * The layers of each level, as offsets from `--layer-sheet`: the overlay of a sheet opened from
 * inside another one covers the sheet below it.
 */
export const SHEET_LAYER_OFFSETS: Readonly<
  Record<SheetStackLevel, { overlay: number; content: number }>
> = {
  0: { overlay: -10, content: 0 },
  1: { overlay: 10, content: 20 },
  2: { overlay: 30, content: 40 },
};

/** The same offsets as classes, written whole so Tailwind finds them. */
const LAYER_CLASSES: Readonly<Record<number, string>> = {
  [-10]: "z-[calc(var(--layer-sheet)_-_10)]",
  0: "z-(--layer-sheet)",
  10: "z-[calc(var(--layer-sheet)_+_10)]",
  20: "z-[calc(var(--layer-sheet)_+_20)]",
  30: "z-[calc(var(--layer-sheet)_+_30)]",
  40: "z-[calc(var(--layer-sheet)_+_40)]",
};

/** 0, 1 or 2: a level out of that range (or not a number) is taken as the nearest one. */
export function sheetStackLevel(level: number | undefined): SheetStackLevel {
  if (level === undefined || Number.isNaN(level)) return 0;
  return Math.min(2, Math.max(0, Math.round(level))) as SheetStackLevel;
}

/** What receives the focus when the sheet opens: its first field, never a button of the header. */
const FIELD =
  "input:not([type='hidden']):not(:disabled), select:not(:disabled), textarea:not(:disabled)";

export interface SheetProps {
  /** The name of the dialog, in the hand-lettered font. */
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  /** The main action, fixed at the foot of the sheet. */
  footer?: ReactNode;
  /** 0, 1 or 2: how many sheets are open below this one. */
  stackLevel?: number;
  /** Gives the focus to a given element instead of the one that had it before opening. */
  returnFocus?: () => void;
  /**
   * What takes the focus when the sheet opens: its first field (the default), or the sheet itself,
   * which keeps the phone's keyboard closed (intent 261215, FR2.1).
   */
  initialFocus?: "field" | "sheet";
  testId?: string;
}

export function Sheet({
  title,
  open,
  onOpenChange,
  children,
  footer,
  stackLevel,
  returnFocus,
  initialFocus = "field",
  testId = "sheet",
}: SheetProps) {
  const level = sheetStackLevel(stackLevel);
  const layers = SHEET_LAYER_OFFSETS[level];
  const contentRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          data-testid={`${testId}-overlay`}
          className={cn("motion-overlay fixed inset-0 bg-overlay", LAYER_CLASSES[layers.overlay])}
        />
        <Dialog.Content
          ref={contentRef}
          data-testid={testId}
          data-stack-level={level}
          data-initial-focus={initialFocus}
          aria-describedby={undefined}
          tabIndex={-1}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            // Still the element that opened the sheet: Radix only returns the focus to a Trigger.
            openerRef.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null;
            if (initialFocus === "sheet") {
              contentRef.current?.focus();
              return;
            }
            const field = bodyRef.current?.querySelector<HTMLElement>(FIELD);
            (field ?? closeRef.current)?.focus();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (returnFocus) returnFocus();
            else if (openerRef.current?.isConnected) openerRef.current.focus();
          }}
          className={cn(
            // `sheet-fit` sets the foot (right above the keyboard) and the height on a phone.
            "motion-sheet sheet-fit fixed inset-x-0 mx-auto flex w-full max-w-[480px] flex-col rounded-t-sheet bg-card text-card-foreground outline-none",
            "md:top-1/2 md:bottom-auto md:max-h-[calc(var(--app-vh,100dvh)_-_48px)] md:w-[calc(100%_-_48px)] md:-translate-y-1/2 md:rounded-sheet",
            LAYER_CLASSES[layers.content],
          )}
        >
          <div
            aria-hidden="true"
            className="mx-auto mt-3 h-1 w-10 shrink-0 rounded-full bg-input md:hidden"
          />
          <div className="flex shrink-0 items-start justify-between gap-3 px-6 pt-4 pb-3 md:pt-6">
            <Dialog.Title className="pt-2 type-sheet">{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button
                ref={closeRef}
                variant="ghost"
                size="icon"
                aria-label="Fechar"
                data-testid={`${testId}-close`}
                className="size-11 shrink-0"
              >
                <Icon name="close" />
              </Button>
            </Dialog.Close>
          </div>
          <div
            ref={bodyRef}
            data-testid={`${testId}-body`}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6"
          >
            {children}
          </div>
          {footer ? (
            <div
              data-testid={`${testId}-footer`}
              className="shrink-0 border-t border-border px-6 pt-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]"
            >
              {footer}
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
