"use client";

// The U7 Perfil controls (F6–F8): "Tema" (radio group), "Sair" and "Excluir minha conta", drawn
// as controls, never as plain links (NFR14.11). "Sair" and a finished deletion go to "Entrar";
// the deletion's notice is chosen by a fixed value of the address.
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Theme } from "@/account/domain/theme";
import { ACCOUNT_MESSAGES } from "@/app/account-messages";
import { Button } from "@/ui-kit/Button/Button";
import { DeleteAccountDialog } from "@/ui-kit/DeleteAccountDialog/DeleteAccountDialog";
import { ThemeSelector } from "@/ui-kit/ThemeSelector/ThemeSelector";
import type { ActionResult } from "../app-handlers";

/**
 * Intent 261213 (FR6): the mail app opens with the recipient and the subject already filled in.
 * Nothing is sent by the app and nothing of the person goes with it: no identifier, no body.
 */
export const FEEDBACK_EMAIL = "contato@orcabeto.com.br";
export const FEEDBACK_SUBJECT = "Sugestão ou problema no Orçabeto";
export const FEEDBACK_HREF = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(FEEDBACK_SUBJECT)}`;

export function FeedbackItem() {
  return (
    <a href={FEEDBACK_HREF} data-testid="profile-feedback" className="block text-foreground">
      Enviar sugestão ou relatar problema
    </a>
  );
}

export function ThemeItem({
  theme,
  setThemeAction,
}: {
  theme: Theme;
  setThemeAction: (input: { theme: string }) => Promise<ActionResult<{ theme: Theme }>>;
}) {
  return (
    <div id="tema">
      <ThemeSelector
        value={theme}
        onChange={async (next) => (await setThemeAction({ theme: next })).ok}
      />
    </div>
  );
}

export function SignOutItem({
  signOutAction,
  label = "Sair",
}: {
  signOutAction: () => Promise<ActionResult<null>>;
  label?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <div id="sair" className="flex flex-col gap-2">
      <Button
        variant="ghost"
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

export function DeleteAccountItem({
  deleteAccountAction,
}: {
  deleteAccountAction: (input: {
    confirmation: string;
  }) => Promise<ActionResult<{ deleted: boolean }>>;
}) {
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
