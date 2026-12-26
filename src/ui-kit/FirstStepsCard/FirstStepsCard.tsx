"use client";

// FirstStepsCard (intent 261220; FR5.1 to FR5.6): "Primeiros passos" on the panel, with the steps of
// the path chosen, what takes her to each one that is missing, the state of the invitation and
// "Dispensar", which is for good. Nothing here is apricot: the highlight of the panel is to register
// an expense. A failed dismissal keeps the card, with the reason.
import { type ReactNode, useRef, useState } from "react";
import type { FirstStep, FirstStepsView } from "@/onboarding/domain/first-steps";
import { Button } from "@/ui-kit/Button/Button";
import { FirstStepsList } from "./FirstStepsList";

export interface FirstStepsCardProps {
  view: FirstStepsView;
  statusOfInvitation: (invitation: { email: string; expiresAt: string }) => string;
  action: (step: FirstStep) => ReactNode;
  /** FR5.6: "Dividir com outra pessoa", for whoever uses it alone. */
  share?: ReactNode;
  /** Resolves with a message to show, or null when it is dismissed. */
  onDismiss: () => Promise<string | null>;
}

export function FirstStepsCard({
  view,
  statusOfInvitation,
  action,
  share,
  onDismiss,
}: FirstStepsCardProps) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [gone, setGone] = useState(false);
  const cardRef = useRef<HTMLElement>(null);

  async function dismiss() {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    // The button leaves with the card: the focus goes to the page it was in.
    const page = cardRef.current?.closest("main");
    const result = await onDismiss();
    setBusy(false);
    if (result) {
      setProblem(result);
      return;
    }
    setGone(true);
    page?.setAttribute("tabindex", "-1");
    page?.focus({ preventScroll: true });
  }

  if (gone) return null;
  return (
    <section
      ref={cardRef}
      aria-labelledby="first-steps-title"
      data-testid="first-steps-card"
      data-path={view.path}
      className="mt-4 rounded-card bg-card p-4"
    >
      <h2 id="first-steps-title" className="type-section">
        Primeiros passos
      </h2>
      <FirstStepsList view={view} statusOfInvitation={statusOfInvitation} action={action} />
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {share}
        <Button
          variant="ghost"
          className="h-11"
          disabled={busy}
          data-testid="first-steps-dismiss"
          onClick={() => void dismiss()}
        >
          Dispensar
        </Button>
      </div>
      {problem ? (
        <p
          role="alert"
          className="pt-2 text-sm font-medium text-destructive"
          data-testid="first-steps-error"
        >
          {problem}
        </p>
      ) : null}
    </section>
  );
}
