// pt-BR texts of the sign-up and sign-in screens (rules.md BR1.x, reliability-requirements).
// The domain returns stable reason keys; only the screens hold the texts.

export const FIELD_MESSAGES: Record<string, string> = {
  "email.invalid": "Digite um email válido",
  "password.weak": "A senha precisa ter pelo menos 8 caracteres, com letras e números",
  "password.required": "Digite sua senha",
  "displayName.required": "Diga como você quer ser chamado",
  "displayName.tooLong": "Use até 60 caracteres",
  // U7 (BR21.2).
  "policy.acceptanceRequired":
    "Para criar a conta, aceite a política de privacidade e os termos de uso.",
};

export const AUTH_MESSAGES = {
  sent: "Enviamos um link de confirmação para o seu email",
  resent: "Enviamos um novo link para o seu email.",
  wrongCredentials: "Email ou senha incorretos.",
  unconfirmed: "Confirme seu email para entrar.",
  rateLimited: "Muitas tentativas. Tente de novo em alguns minutos.",
  unavailable: "Não foi possível entrar agora. Tente de novo em alguns minutos.",
  emailFailed: "Não foi possível enviar o email agora. Tente reenviar em alguns minutos.",
  linkInvalid: "Este link não vale mais.",
  forbidden: "Não foi possível concluir o pedido. Recarregue a página e tente de novo.",
  // Intent 261220 (FR6.4): "organizador", never "espaço", for the shared place.
  activationFailed: "Não foi possível preparar seu organizador. Tentar de novo.",
} as const;

export function fieldMessage(reason: string | undefined): string | undefined {
  return reason ? FIELD_MESSAGES[reason] : undefined;
}
