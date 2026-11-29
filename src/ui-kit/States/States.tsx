// Empty, loading and error states (FR10.3, interaction-spec "Estados"): loading uses muted
// blocks shaped like the content (no pulse with prefers-reduced-motion), empty brings a
// sentence, and error brings "Não foi possível carregar. Tentar de novo.".
import type { ReactNode } from "react";
import { Button } from "@/ui-kit/Button/Button";

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p
      data-testid="empty-state"
      className="py-12 text-center text-[15px] leading-[22px] text-muted-foreground"
    >
      {children}
    </p>
  );
}

export function LoadingRows({ rows = 3 }: { rows?: number }) {
  return (
    <div data-testid="loading-state" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">Carregando…</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} aria-hidden="true" className="flex items-center gap-3 py-3">
          <span className="size-9 shrink-0 animate-pulse rounded-md bg-muted motion-reduce:animate-none" />
          <span className="flex-1 space-y-2">
            <span className="block h-4 w-2/5 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <span className="block h-3 w-1/4 animate-pulse rounded bg-muted motion-reduce:animate-none" />
          </span>
          <span className="h-4 w-20 animate-pulse rounded bg-muted motion-reduce:animate-none" />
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
      className="flex flex-col items-center gap-3 py-12 text-center"
    >
      <p className="text-[15px] leading-[22px] text-foreground">{message}</p>
      {detail ? <p className="text-xs text-muted-foreground">{detail}</p> : null}
      <Button variant="outline" onClick={onRetry} data-testid="retry-button">
        {actionLabel}
      </Button>
    </div>
  );
}
