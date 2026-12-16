"use client";

// The U7 Perfil controls (F6–F8): "Tema" (radio group), "Sair" and "Excluir minha conta", drawn
// as controls, never as plain links (NFR14.11). "Sair" and a finished deletion go to "Entrar";
// the deletion's notice is chosen by a fixed value of the address.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ACCOUNT_MESSAGES } from "@/app/account-messages";
import { Button } from "@/ui-kit/Button/Button";
import { DeleteAccountDialog } from "@/ui-kit/DeleteAccountDialog/DeleteAccountDialog";
import { ThemeSelector } from "@/ui-kit/ThemeSelector/ThemeSelector";
import type { ActionResult } from "../app-handlers";
import { PROFILE_ROW } from "./profile-row";

/**
 * Intent 261213 (FR6): the mail app opens with the recipient and the subject already filled in.
 * Nothing is sent by the app and nothing of the person goes with it: no identifier, no body.
 */
export const FEEDBACK_EMAIL = "contato@orcabeto.com.br";
export const FEEDBACK_SUBJECT = "Sugestão ou problema no Orçabeto";
export const FEEDBACK_HREF = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(FEEDBACK_SUBJECT)}`;

export function FeedbackItem() {
  return (
    <a href={FEEDBACK_HREF} data-testid="profile-feedback" className={PROFILE_ROW}>
      Enviar sugestão ou relatar problema
    </a>
  );
}

/** Intent 261214 (FR4.4): the same choice as the theme button at the top of the screens. */
export function ThemeItem() {
  return (
    <div id="tema" className="py-3">
      <ThemeSelector />
    </div>
  );
}

export interface SignOutItemProps {
  signOutAction: () => Promise<ActionResult<null>>;
  label?: string;
}

/** Also under "Antes de começar" (U7): the outlined action, never the main one (FR6.2). */
export function SignOutItem({ signOutAction, label = "Sair" }: SignOutItemProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div id="sair" className="flex flex-col gap-2">
      <Button
        size="lg"
        block
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await signOutAction();
            if (result.ok) router.replace("/entrar");
            else setMessage(result.message);
          })
        }
        data-testid="sign-out"
      >
        {pending ? "Saindo…" : label}
      </Button>
      {message ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {message}
        </p>
      ) : null}
    </div>
  );
}

export interface DeleteAccountItemProps {
  deleteAccountAction: (input: {
    confirmation: string;
  }) => Promise<ActionResult<{ deleted: boolean }>>;
}

export function DeleteAccountItem({ deleteAccountAction }: DeleteAccountItemProps) {
  const router = useRouter();
  return (
    <div id="excluir">
      <DeleteAccountDialog
        onDelete={async (confirmation) => {
          const result = await deleteAccountAction({ confirmation });
          if (result.ok) {
            // "conta já excluída" (deleted: false) goes the same way, without a technical error.
            router.replace("/entrar?aviso=conta-excluida");
            return null;
          }
          if (result.reason === "session_revoked") return ACCOUNT_MESSAGES.sessionEnded;
          if (result.kind === "validation") return ACCOUNT_MESSAGES.confirmationRequired;
          return ACCOUNT_MESSAGES.deleteFailed;
        }}
      />
    </div>
  );
}
