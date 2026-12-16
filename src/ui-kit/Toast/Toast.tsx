"use client";

// Success toast announced politely to screen readers (interaction-spec "Feedback"). It closes
// on its own after 5 s. U4: an optional action next to the message, such as "Desfazer" (BR14.4);
// the message keeps its own element, so its text is only the message. Work
// 261209-usability-quick-wins (FR1.2, FR2.4, NFR1): an optional link before the action, such as
// "Ver fatura", both with touch targets of at least 44 × 44 px; the toast sits above the (+) and
// the bottom navigation bar (`--bottom-nav-offset`, src/app/globals.css). Intent 261214, U3 (FR9.1):
// it comes up and fades in, and goes away the same way in 200 ms (`motion-notice`). While it goes,
// the last text stays on the screen, inert and hidden from screen readers; a new message replaces it
// at once. With "reduzir movimento" it simply disappears.
import Link from "next/link";
import { useEffect, useState } from "react";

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

/** How long the toast takes to go away: `--motion-notice` of src/ui-kit/tokens.css. */
export const TOAST_EXIT_MS = 200;

const CONTROL =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm px-1 text-sm font-semibold underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

const BOX =
  "motion-notice pointer-events-auto flex items-center gap-3 rounded-field bg-foreground px-4 py-1.5 text-background";

interface ToastContent {
  message: string;
  action: ToastAction | null;
  link: ToastLink | null;
}

function prefersLessMotion(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function ToastBody({ content, leaving }: { content: ToastContent; leaving: boolean }) {
  const { message, link, action } = content;
  return (
    <div
      data-state={leaving ? "closed" : "open"}
      data-testid={leaving ? "toast-leaving" : undefined}
      aria-hidden={leaving || undefined}
      inert={leaving}
      className={BOX}
    >
      <p data-testid={leaving ? undefined : "toast"} className="py-1.5 text-sm font-medium">
        {message}
      </p>
      {link ? (
        <Link
          href={link.href}
          data-testid={leaving ? undefined : (link.testId ?? "toast-link")}
          className={CONTROL}
        >
          {link.label}
        </Link>
      ) : null}
      {action ? (
        <button
          type="button"
          data-testid={leaving ? undefined : (action.testId ?? "toast-action")}
          onClick={action.onClick}
          className={CONTROL}
        >
          {action.label}
        </button>
      ) : null}
    </div>
  );
}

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
  const current: ToastContent | null = message
    ? { message, action: action ?? null, link: link ?? null }
    : null;
  // What was on the screen before the message last changed, to show it while it goes away.
  const [previous, setPrevious] = useState<ToastContent | null>(current);
  const [leaving, setLeaving] = useState<ToastContent | null>(null);
  if ((previous?.message ?? null) !== (current?.message ?? null)) {
    setPrevious(current);
    setLeaving(current ? null : previous);
  }

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, durationMs);
    return () => clearTimeout(timer);
  }, [message, onDismiss, durationMs]);

  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(null), prefersLessMotion() ? 0 : TOAST_EXIT_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  return (
    <div
      aria-live="polite"
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(6rem+var(--bottom-nav-offset,0px))] z-(--layer-toast) flex justify-center px-6"
    >
      {/* A new message is a new element, so it comes up again. */}
      {current ? (
        <ToastBody key={`open:${current.message}`} content={current} leaving={false} />
      ) : leaving ? (
        <ToastBody key="leaving" content={leaving} leaving />
      ) : null}
    </div>
  );
}
