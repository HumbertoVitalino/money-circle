"use client";

// The welcome (intent 261206, U4; R2, F1, F2, BR2.1 to BR2.3): it tells that the income and the
// starting wealth now live in the profile, and offers [Configurar rendimentos] or "Fazer depois".
// "Fazer depois" is written once (BR2.3) and leads to the panel in its empty state; a failure keeps
// her here with the message and [Tentar de novo]. The screen loads no data. Work
// 261209-usability-quick-wins (FR4.1): a text for whoever just arrived, in place of the text about
// the move of the income to the profile.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ActionResult } from "@/app/(app)/app-handlers";
import { APP_MESSAGES } from "@/app/(app)/messages";
import { Button, buttonVariants } from "@/ui-kit/Button/Button";

export const WELCOME_TITLE = "Bem-vindo ao Orçabeto";
export const WELCOME_TEXT =
  "Conte como você recebe e quanto você tem hoje para ver quanto sobra no mês. Leva 1 minuto.";

export function WelcomeScreen({ deferAction }: { deferAction: () => Promise<ActionResult<void>> }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<string | null>(null);

  function defer() {
    setFailure(null);
    startTransition(async () => {
      try {
        const result = await deferAction();
        if (result.ok) {
          router.push("/painel");
          return;
        }
        setFailure(
          result.correlationId
            ? `${result.message} Código: ${result.correlationId}`
            : result.message,
        );
      } catch {
        setFailure(APP_MESSAGES.unexpected);
      }
    });
  }

  return (
    <section aria-labelledby="welcome-title" data-testid="welcome" className="flex flex-col gap-4">
      <h1 id="welcome-title" className="text-[22px] leading-[28px] font-semibold">
        {WELCOME_TITLE}
      </h1>
      <p data-testid="welcome-text" className="text-[15px] leading-[22px]">
        {WELCOME_TEXT}
      </p>
      <div className="flex flex-col gap-2 pt-4">
        <Link
          href="/perfil/rendimentos"
          data-testid="welcome-configure"
          className={buttonVariants({ variant: "primary" })}
        >
          Configurar rendimentos
        </Link>
        <Button
          variant="ghost"
          data-testid="welcome-defer"
          disabled={pending}
          aria-busy={pending || undefined}
          onClick={defer}
        >
          Fazer depois
        </Button>
      </div>
      {failure ? (
        <div role="alert" data-testid="welcome-error" className="flex flex-col gap-2 text-sm">
          <p>{failure}</p>
          <Button
            variant="outline"
            size="sm"
            className="self-start"
            data-testid="welcome-retry"
            onClick={defer}
          >
            Tentar de novo
          </Button>
        </div>
      ) : null}
    </section>
  );
}
