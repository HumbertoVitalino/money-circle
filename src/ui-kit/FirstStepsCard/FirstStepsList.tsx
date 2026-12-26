// The list of the first steps (intent 261220; FR1.7, FR5.1 to FR5.3), in the card of the panel and at
// the end of the guided steps. The state of each one is written, never only an icon or a colour.
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type {
  FirstStep,
  FirstStepId,
  FirstStepState,
  FirstStepsView,
} from "@/onboarding/domain/first-steps";
import { Icon } from "@/ui-kit/Icon/Icon";

export const STEP_LABELS: Record<FirstStepId, string> = {
  organizer: "Criar o organizador",
  invite: "Convidar a outra pessoa",
  income: "Informar sua renda",
  consent: "Usar sua renda na Divisão",
  "first-expense": "Registrar o primeiro gasto",
};

const STATE_LABELS: Record<FirstStepState, string> = {
  done: "Feito",
  waiting: "Esperando a outra pessoa",
  todo: "Falta fazer",
};

/** "Beto entrou", "Beto e Caio entraram" (FR5.3). */
export function enteredText(names: readonly string[]): string {
  if (names.length === 1) return `${names[0]} entrou`;
  return `${names.slice(0, -1).join(", ")} e ${names.at(-1)} entraram`;
}

export function FirstStepsList({
  view,
  statusOfInvitation,
  action,
}: {
  view: FirstStepsView;
  /** "Convite enviado para [email], vale até dd/mm". */
  statusOfInvitation: (invitation: { email: string; expiresAt: string }) => string;
  /** What takes her to a step that is not done. */
  action?: (step: FirstStep) => ReactNode;
}) {
  function detailOf(step: FirstStep): string | null {
    if (step.id === "organizer" && view.organizer) return view.organizer.name;
    if (step.id !== "invite") return null;
    if (view.otherMembers.length > 0) return enteredText(view.otherMembers);
    return view.invitation ? statusOfInvitation(view.invitation) : null;
  }

  return (
    <ol className="flex flex-col divide-y divide-border" data-testid="first-steps-list">
      {view.steps.map((step) => {
        const detail = detailOf(step);
        return (
          <li
            key={step.id}
            data-testid={`first-step-${step.id}`}
            data-state={step.state}
            className="flex items-start gap-3 py-3"
          >
            <span
              aria-hidden="true"
              className={cn(
                "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full",
                step.state === "done"
                  ? "bg-foreground text-background"
                  : "border-[1.5px] border-input",
              )}
            >
              {step.state === "done" ? <Icon name="done" className="size-4" /> : null}
            </span>
            <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
              <p className="type-body font-bold">{STEP_LABELS[step.id]}</p>
              <p className="type-caption text-muted-foreground" data-testid="first-step-state">
                {STATE_LABELS[step.state]}
              </p>
              {detail ? (
                <p
                  className="max-w-full type-caption break-words text-muted-foreground"
                  data-testid="first-step-detail"
                >
                  {detail}
                </p>
              ) : null}
              {step.state !== "done" && action ? action(step) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
