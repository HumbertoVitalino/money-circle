"use client";

// Success toast announced politely to screen readers (interaction-spec "Feedback"). It closes
// on its own after 5 s. U4: an optional action next to the message, such as "Desfazer" (BR14.4);
// the message keeps its own element, so its text is only the message.
import { useEffect } from "react";

export interface ToastAction {
  label: string;
  onClick: () => void;
  testId?: string;
}

export function Toast({
  message,
  onDismiss,
  durationMs = 5_000,
  action,
}: {
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
  action?: ToastAction | null;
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
      className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-6"
    >
      {message ? (
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg bg-foreground px-4 py-3 text-background shadow-card">
          <p data-testid="toast" className="text-sm font-medium">
            {message}
          </p>
          {action ? (
            <button
              type="button"
              data-testid={action.testId ?? "toast-action"}
              onClick={action.onClick}
              className="rounded-sm text-sm font-semibold underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {action.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
