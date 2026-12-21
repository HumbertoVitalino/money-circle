"use client";

// "Antes de começar" (F3; BR21.4, BR21.5, BR21.24): the texts' links, the acceptance box,
// "Continuar" (disabled until the box is ticked) and "Sair"; "Excluir minha conta" only for who
// has a profile, "Não quero criar a conta" only for who has none. When the versions change with
// the screen open, nothing is written and the page reloads with the new text.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ACCOUNT_MESSAGES } from "@/app/account-messages";
import type { LegalDocumentScreenView } from "@/app/_server/legal-documents";
import type { EntryLanding } from "@/app/_server/entry-landing";
import type { ActionResult } from "@/app/(app)/app-handlers";
import { DeleteAccountItem, SignOutItem } from "@/app/(app)/perfil/AccountItems";
import { Button } from "@/ui-kit/Button/Button";
import { PolicyAcceptance } from "@/ui-kit/PolicyAcceptance/PolicyAcceptance";

const DATE = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });

export interface BeforeYouStartScreenProps {
  hasProfile: boolean;
  policy: LegalDocumentScreenView;
  terms: LegalDocumentScreenView;
  acceptAction: (input: {
    policyVersion: string;
    termsVersion: string;
    accepted: boolean;
  }) => Promise<ActionResult<{ activated: boolean; landing: EntryLanding }>>;
  giveUpAction: () => Promise<ActionResult<{ removed: boolean }>>;
  signOutAction: () => Promise<ActionResult<null>>;
  deleteAccountAction: (input: {
    confirmation: string;
  }) => Promise<ActionResult<{ deleted: boolean }>>;
}

export function BeforeYouStartScreen({
  hasProfile,
  policy,
  terms,
  acceptAction,
  giveUpAction,
  signOutAction,
  deleteAccountAction,
}: BeforeYouStartScreenProps) {
  const router = useRouter();
  const [accepted, setAccepted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const effectiveFrom = [policy.effectiveFrom, terms.effectiveFrom].sort().at(-1) ?? "";

  function continueWithAcceptance() {
    setMessage(null);
    startTransition(async () => {
      const result = await acceptAction({
        policyVersion: policy.version,
        termsVersion: terms.version,
        accepted,
      });
      if (result.ok) {
        // Intent 261220 (FR4.2): the open invitation, or the panel, as the server decided.
        router.replace(result.value.landing);
        return;
      }
      setMessage(result.message);
      // NFR9.33: a new version was published with the screen open; show it.
      if (result.kind === "conflict") {
        setAccepted(false);
        router.refresh();
      }
    });
  }

  function giveUp() {
    setMessage(null);
    startTransition(async () => {
      const result = await giveUpAction();
      if (result.ok) router.replace("/entrar?aviso=nada-guardado");
      else setMessage(result.message);
    });
  }

  return (
    <section
      aria-labelledby="before-title"
      className="flex flex-col gap-5"
      data-testid="before-you-start"
    >
      <h1 id="before-title" className="type-section">
        Antes de começar
      </h1>
      <p className="type-body" data-testid="before-intro">
        {hasProfile
          ? [
              ACCOUNT_MESSAGES.newVersion,
              // Intent 261206, U7 (F8.2): what the new version starts to cover.
              ...[policy.whatChanged, terms.whatChanged].filter(Boolean),
              `Em vigor desde ${DATE.format(new Date(`${effectiveFrom}T12:00:00Z`))}.`,
            ].join(" ")
          : ACCOUNT_MESSAGES.firstAccess}
      </p>
      <PolicyAcceptance
        checked={accepted}
        onChange={setAccepted}
        policy={policy}
        terms={terms}
        testId="before-acceptance"
      />
      {message ? (
        <p
          role="alert"
          className="text-sm font-medium text-destructive"
          data-testid="before-message"
        >
          {message}
        </p>
      ) : null}
      <Button
        variant="accent"
        size="lg"
        block
        disabled={!accepted || pending}
        onClick={continueWithAcceptance}
        data-testid="before-continue"
      >
        {pending ? "Enviando…" : "Continuar"}
      </Button>
      <SignOutItem signOutAction={signOutAction} />
      {hasProfile ? (
        <DeleteAccountItem deleteAccountAction={deleteAccountAction} />
      ) : (
        <Button
          variant="link"
          size="lg"
          block
          disabled={pending}
          onClick={giveUp}
          data-testid="before-give-up"
        >
          Não quero criar a conta
        </Button>
      )}
    </section>
  );
}
