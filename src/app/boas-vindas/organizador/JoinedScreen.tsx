// "Você entrou em [organizador]" (intent 261220; FR4.3): the confirmation of who accepted an
// invitation. Who is already there, what everybody sees and what stays only hers, how the bills are
// divided, and the next step: her income or, when she already has one, the Divisão. Seeing the
// organizer is one tap away (NFR1).
import Link from "next/link";
import { OpenOrganizerButton, type SwitchAction } from "@/app/(app)/OpenOrganizer";
import type { JoinedOrganizer } from "@/app/_server/onboarding-use-cases";
import { STEP_PARAMS } from "@/onboarding/domain/guided-flow";
import { BrandMascot } from "@/ui-kit/BrandMascot/BrandMascot";
import { buttonVariants } from "@/ui-kit/Button/Button";
import { SplitExplanation } from "@/ui-kit/SplitExplanation/SplitExplanation";

export function whoIsThere(names: readonly string[]): string {
  if (names.length === 0) return "Por enquanto, só você está aqui.";
  if (names.length === 1) return `${names[0]} já está aqui.`;
  return `${names.slice(0, -1).join(", ")} e ${names.at(-1)} já estão aqui.`;
}

export function JoinedScreen({
  organizer,
  switchAction,
}: {
  organizer: JoinedOrganizer;
  switchAction: SwitchAction;
}) {
  const { organizerId, name, otherMembers, hasIncome } = organizer;
  return (
    <section
      aria-labelledby="joined-title"
      data-testid="joined"
      className="flex flex-1 flex-col gap-6 pt-6"
    >
      <div className="flex flex-col gap-2">
        <BrandMascot pose="playing" className="mx-auto mb-2 h-auto w-[140px] max-w-full" />
        <h1 id="joined-title" className="type-title break-words" data-testid="joined-title">
          Você entrou em {name}
        </h1>
        <p className="type-body break-words" data-testid="joined-members">
          {whoIsThere(otherMembers)}
        </p>
      </div>
      <dl className="flex flex-col gap-3 rounded-card bg-card p-4">
        <div className="flex flex-col gap-1">
          <dt className="type-label">O que todos veem</dt>
          <dd className="type-body text-muted-foreground" data-testid="joined-shared">
            Os gastos deste organizador, quem registrou cada um e quanto cabe a cada pessoa.
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="type-label">O que é só seu</dt>
          <dd className="type-body text-muted-foreground" data-testid="joined-private">
            Seu organizador Pessoal, seu saldo e sua renda. Na Divisão, você escolhe se mostra o
            valor da renda ou só a proporção.
          </dd>
        </div>
      </dl>
      <SplitExplanation className="rounded-card bg-card p-4" />
      <div className="flex flex-col gap-2">
        {hasIncome ? (
          <OpenOrganizerButton
            organizerId={organizerId}
            path="/divisao"
            switchAction={switchAction}
            variant="accent"
            size="lg"
            block
            testId="joined-split"
          >
            Abrir a Divisão
          </OpenOrganizerButton>
        ) : (
          <Link
            href={`/boas-vindas?passo=${STEP_PARAMS.income}`}
            data-testid="joined-income"
            className={buttonVariants({ variant: "accent", size: "lg", block: true })}
          >
            Informar minha renda
          </Link>
        )}
        <OpenOrganizerButton
          organizerId={organizerId}
          path="/inicio"
          switchAction={switchAction}
          variant="link"
          size="lg"
          block
          testId="joined-open"
        >
          Ver o organizador
        </OpenOrganizerButton>
      </div>
    </section>
  );
}
