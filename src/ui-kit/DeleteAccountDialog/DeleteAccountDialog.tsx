"use client";

// DeleteAccountDialog (F8; BR21.16, NFR8.7): "Excluir minha conta" opens the destructive
// ConfirmDialog with what is deleted and what stays. "Excluir conta" is enabled only when the
// field holds exactly EXCLUIR (spaces at the ends ignored); while sending it shows "Excluindo…".
// A failure keeps the dialog open with the message and the focus on the button.
import { useRef, useState } from "react";
import { isDeletionConfirmed } from "@/account/domain/account-deletion";
import { Button } from "@/ui-kit/Button/Button";
import { ConfirmDialog } from "@/ui-kit/ConfirmDialog/ConfirmDialog";
import { TextField } from "@/ui-kit/TextField/TextField";

export const DELETE_IMPACT =
  "Apagamos o seu perfil, os seus aceites, o espaço Pessoal, os cartões e os organizadores em que você é a única participante. Nos organizadores compartilhados, os seus lançamentos ficam para as outras pessoas, como de um ex-membro, e a posse passa para quem entrou primeiro. Isso não pode ser desfeito.";

export interface DeleteAccountDialogProps {
  /** Resolves with a message to show, or null when the account is gone. */
  onDelete: (confirmation: string) => Promise<string | null>;
  triggerLabel?: string;
  testId?: string;
}

export function DeleteAccountDialog({
  onDelete,
  triggerLabel = "Excluir minha conta",
  testId = "delete-account",
}: DeleteAccountDialogProps) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <Button
        ref={triggerRef}
        variant="destructive"
        size="lg"
        block
        onClick={() => setOpen(true)}
        data-testid={`${testId}-open`}
      >
        {triggerLabel}
      </Button>
      <ConfirmDialog
        open={open}
        title="Excluir sua conta?"
        impact={DELETE_IMPACT}
        confirmLabel="Excluir conta"
        loadingLabel="Excluindo…"
        confirmDisabled={!isDeletionConfirmed(text)}
        onConfirm={() => onDelete(text)}
        onClose={() => {
          setOpen(false);
          setText("");
        }}
        returnFocus={() => triggerRef.current?.focus()}
        testId={`${testId}-dialog`}
      >
        <TextField
          className="mt-4"
          label="Digite EXCLUIR para confirmar"
          name="confirmation"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
          data-testid={`${testId}-confirmation`}
        />
      </ConfirmDialog>
    </>
  );
}
