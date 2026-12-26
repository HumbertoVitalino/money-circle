// Empty, loading and error states (FR10.3, interaction-spec "Estados"). Intent 261214, U3 (FR7.1,
// FR7.2, FR13.1; interaction-spec.md "EmptyState com a gatinha"): the empty state brings the kitten
// asleep, an optional title (an h2), the sentence and the main action of that place. Inside a block
// with amounts she stays out (`mascot={false}`, FR3.3). A screen that passes only the sentence, as
// the screens did before, keeps working. Loading uses rows shaped like the content (no pulse with
// "reduzir movimento"); the error keeps its message and "Tentar de novo".
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BrandMascot } from "@/ui-kit/BrandMascot/BrandMascot";
import { Button } from "@/ui-kit/Button/Button";

/** The title of every empty list (U4, FR7.2); each list changes only the sentence and the action. */
export const EMPTY_TITLE = "Nada por aqui ainda.";

export interface EmptyStateProps {
  /** The sentence, as in "Que tal registrar o primeiro gasto?". */
  children?: ReactNode;
  /** A short title in the tone of the brand, as in "Nada por aqui ainda.". */
  title?: string;
  /** The main action of that place. */
  action?: ReactNode;
  /** False inside a block with amounts (FR3.3). */
  mascot?: boolean;
}

export function EmptyState({ children, title, action, mascot = true }: EmptyStateProps) {
  return (
    <div
      data-testid="empty-state"
      className={cn("flex flex-col items-center gap-2 text-center", mascot ? "py-10" : "py-8")}
    >
      {mascot ? (
        <BrandMascot pose="sleeping" className="mb-2 h-auto w-36 text-muted-foreground" />
      ) : null}
      {title ? <h2 className="type-section text-foreground">{title}</h2> : null}
      {children ? <p className="max-w-[32ch] type-body text-muted-foreground">{children}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function LoadingRows({ rows = 3 }: { rows?: number }) {
  return (
    <div data-testid="loading-state" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Carregando…</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} aria-hidden="true" className="flex items-center gap-3 py-3">
          <span className="size-10 shrink-0 animate-pulse rounded-field bg-muted motion-reduce:animate-none" />
          <span className="flex-1 space-y-2">
            <span className="block h-4 w-2/5 animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
            <span className="block h-3 w-1/4 animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
          </span>
          <span className="h-4 w-20 animate-pulse rounded-full bg-muted motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

export function ErrorState({
  message = "Não foi possível carregar.",
  actionLabel = "Tentar de novo",
  onRetry,
  detail,
}: {
  message?: string;
  actionLabel?: string;
  onRetry: () => void;
  detail?: string;
}) {
  return (
    <div
      data-testid="error-state"
      role="alert"
      className="mt-4 flex flex-col items-center gap-3 rounded-card bg-card px-6 py-10 text-center"
    >
      <p className="type-section text-foreground">{message}</p>
      {detail ? <p className="type-caption text-muted-foreground">{detail}</p> : null}
      <Button variant="outline" onClick={onRetry} data-testid="retry-button" className="mt-2">
        {actionLabel}
      </Button>
    </div>
  );
}
