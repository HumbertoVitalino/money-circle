"use client";

// Success toast announced politely to screen readers (interaction-spec "Feedback"). It closes
// on its own after 5 s.
import { useEffect } from "react";

export function Toast({
  message,
  onDismiss,
  durationMs = 5_000,
}: {
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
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
        <p
          data-testid="toast"
          className="pointer-events-auto rounded-lg bg-foreground px-4 py-3 text-sm font-medium text-background shadow-card"
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
