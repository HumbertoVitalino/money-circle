// Account domain: the confirmation of the account deletion (AccountDeletion, BR21.16). "Excluir
// conta" is enabled only when the field holds exactly EXCLUIR, ignoring spaces at the ends; the
// server checks the text again and refuses without effect otherwise.
export const DELETE_CONFIRMATION = "EXCLUIR";

export const DELETION_REASONS = {
  confirmation: "account.confirmationRequired",
  failed: "account.deleteFailed",
} as const;

export function isDeletionConfirmed(text: unknown): boolean {
  return typeof text === "string" && text.trim() === DELETE_CONFIRMATION;
}
