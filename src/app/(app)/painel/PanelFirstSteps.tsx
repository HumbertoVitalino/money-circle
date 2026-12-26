"use client";

// The card "Primeiros passos" bound to the app (intent 261220; FR5.1, FR5.4, FR5.6): each missing step
// goes to its own screen of the guided steps, or to the screen of the organizer where it is done.
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { FirstStep, FirstStepsView } from "@/onboarding/domain/first-steps";
import { STEP_PARAMS } from "@/onboarding/domain/guided-flow";
import { buttonVariants } from "@/ui-kit/Button/Button";
import { FirstStepsCard } from "@/ui-kit/FirstStepsCard/FirstStepsCard";
import type { ActionResult } from "../app-handlers";
import { APP_MESSAGES, invitationStatus } from "../messages";
import { OpenOrganizerButton, type SwitchAction } from "../OpenOrganizer";

const ACTION = cn(buttonVariants({ variant: "outline" }), "mt-2 h-11");

function StepLink({ step, href, children }: { step: FirstStep; href: string; children: string }) {
  return (
    <Link href={href} data-testid={`first-step-go-${step.id}`} className={ACTION}>
      {children}
    </Link>
  );
}

const guided = (step: keyof typeof STEP_PARAMS) => `/boas-vindas?passo=${STEP_PARAMS[step]}`;

export function PanelFirstSteps({
  view,
  switchAction,
  dismissAction,
}: {
  view: FirstStepsView;
  switchAction: SwitchAction;
  dismissAction: () => Promise<ActionResult<void>>;
}) {
  const { organizer } = view;

  function open(step: FirstStep, path: string, label: string) {
    if (!organizer) return null;
    return (
      <OpenOrganizerButton
        organizerId={organizer.organizerId}
        path={path}
        switchAction={switchAction}
        variant="outline"
        className="mt-2 h-11"
        testId={`first-step-go-${step.id}`}
      >
        {label}
      </OpenOrganizerButton>
    );
  }

  function action(step: FirstStep) {
    switch (step.id) {
      case "organizer":
        return (
          <StepLink step={step} href={guided("organizer")}>
            Criar organizador
          </StepLink>
        );
      case "invite":
        // Waiting: Membros has "Reenviar" and "Cancelar".
        if (step.state === "waiting") return open(step, "/membros", "Ver o convite");
        return organizer ? (
          <StepLink step={step} href={guided("invite")}>
            Convidar
          </StepLink>
        ) : null;
      case "income":
        return (
          <StepLink step={step} href={guided("income")}>
            Informar minha renda
          </StepLink>
        );
      case "consent":
        return open(step, "/divisao", "Abrir a Divisão");
      case "first-expense":
        return (
          <StepLink step={step} href="/inicio">
            Registrar gasto
          </StepLink>
        );
    }
  }

  return (
    <FirstStepsCard
      view={view}
      statusOfInvitation={invitationStatus}
      action={action}
      share={
        view.path === "solo" ? (
          <Link
            href={guided("organizer")}
            data-testid="first-steps-share"
            className={cn(buttonVariants({ variant: "link" }), "h-11")}
          >
            Dividir com outra pessoa
          </Link>
        ) : null
      }
      onDismiss={async () => {
        try {
          const result = await dismissAction();
          if (result.ok) return null;
          return result.correlationId
            ? `${result.message} Código: ${result.correlationId}`
            : result.message;
        } catch {
          return APP_MESSAGES.unexpected;
        }
      }}
    />
  );
}
