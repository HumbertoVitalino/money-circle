// pt-BR texts of the U7 screens and answers (functional-spec.md F1–F8). The domain and the
// handlers return stable keys and outcomes; only these texts reach the person.
export const ACCOUNT_MESSAGES = {
  // F2 (BR21.8): a cancelled authorization shows nothing; a failure shows this.
  googleFailed: "Não foi possível entrar com o Google. Tente de novo.",
  // F3.
  firstAccess: "Para usar o Orçabeto, leia e aceite a política de privacidade e os termos de uso.",
  newVersion: "Atualizamos nossa política de privacidade e/ou nossos termos de uso.",
  versionChanged: "Os textos acabaram de ser atualizados. Leia a nova versão para continuar.",
  acceptanceRequired: "Para continuar, aceite a política de privacidade e os termos de uso.",
  nothingKept: "Nada foi guardado.",
  // F4 (BR21.9–BR21.11).
  recoverySent: "Se houver uma conta com este email, enviamos um link para criar uma nova senha.",
  linkUsed: "Este link já foi usado",
  linkExpired: "Este link expirou",
  passwordChanged: "Senha alterada.",
  // F5, BR21.22.
  sessionEnded: "Sua sessão terminou. Entre de novo para continuar.",
  // F8 (BR21.18).
  accountDeleted: "Sua conta foi excluída.",
  deleteFailed: "Não foi possível excluir sua conta. Nada foi apagado. Tente de novo.",
  confirmationRequired: "Digite EXCLUIR para confirmar.",
  // Shared.
  forbidden: "Não foi possível concluir o pedido. Recarregue a página e tente de novo.",
  unavailable: "Não foi possível concluir agora. Tente de novo em alguns minutos.",
  rateLimited: "Muitas tentativas. Tente de novo em alguns minutos.",
} as const;

/** The notices of the sign-in screen (T1), chosen by a fixed query value, never by free text. */
export const SIGN_IN_NOTICES = {
  "conta-excluida": ACCOUNT_MESSAGES.accountDeleted,
  "nada-guardado": ACCOUNT_MESSAGES.nothingKept,
  "sessao-encerrada": ACCOUNT_MESSAGES.sessionEnded,
  "google-falhou": ACCOUNT_MESSAGES.googleFailed,
} as const;

export type SignInNotice = keyof typeof SIGN_IN_NOTICES;

export function signInNotice(value: string | string[] | undefined): string | null {
  return typeof value === "string" && Object.hasOwn(SIGN_IN_NOTICES, value)
    ? SIGN_IN_NOTICES[value as SignInNotice]
    : null;
}
