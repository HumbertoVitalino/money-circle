"use client";

// Success toast announced politely to screen readers (interaction-spec "Feedback"). It closes
// on its own after 5 s. U4: an optional action next to the message, such as "Desfazer" (BR14.4);
// the message keeps its own element, so its text is only the message. Work
// 261209-usability-quick-wins (FR1.2, FR2.4, NFR1): an optional link before the action, such as
// "Ver fatura", both with touch targets of at least 44 × 44 px; the toast sits above the (+) and
// the bottom navigation bar (`--bottom-nav-offset`, src/app/globals.css).
import Link from "next/link";
import { useEffect } from "react";

export interface ToastAction {
  label: string;
  onClick: () => void;
  testId?: string;
}

/** FR1.2: a link of the toast, such as "Ver fatura" to the invoice of the purchase. */
export interface ToastLink {
  label: string;
  href: string;
  testId?: string;
}

const CONTROL =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm px-1 text-sm font-semibold underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

export function Toast({
  message,
  onDismiss,
  durationMs = 5_000,
  action,
  link,
}: {
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
  action?: ToastAction | null;
  link?: ToastLink | null;
}) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [message, onDismiss, durationMs]);

  return (
    <div
      aria-live="polite"
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(6rem+var(--bottom-nav-offset,0px))] z-50 flex justify-center px-6"
    >
      {message ? (
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg bg-foreground px-4 py-1.5 text-background shadow-card">
          <p data-testid="toast" className="py-1.5 text-sm font-medium">
            {message}
          </p>
          {link ? (
            <Link href={link.href} data-testid={link.testId ?? "toast-link"} className={CONTROL}>
              {link.label}
            </Link>
          ) : null}
          {action ? (
            <button
              type="button"
              data-testid={action.testId ?? "toast-action"}
              onClick={action.onClick}
              className={CONTROL}
            >
              {action.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
