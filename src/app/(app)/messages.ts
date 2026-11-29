// pt-BR texts of the home and quick record (rules.md BR4.x, FR10.3, NFR9.2).
export const RECORD_MESSAGES: Record<string, string> = {
  "amount.zero": "Digite um valor",
  "amount.max": "O valor máximo é R$ 9.999.999,99",
  "amount.invalid": "Digite um valor",
  "category.invalid": "Escolha uma categoria",
  "idempotencyKey.invalid": "Algo deu errado. Tente de novo.",
  "organizer.not_found": "Não encontrado.",
  "transaction.idempotencyConflict":
    "Este registro já foi feito com outros dados. Abra o registro de novo.",
  input: "Confira os dados e tente de novo.",
};

export const APP_MESSAGES = {
  recorded: "Gasto registrado.",
  unexpected: "Algo deu errado. Tente de novo.",
  signedOut: "Sua sessão terminou. Entre de novo.",
  forbidden: "Não foi possível concluir o pedido. Recarregue a página e tente de novo.",
  notFound: "Não encontrado.",
  loadFailed: "Não foi possível carregar.",
  empty: "Nenhum lançamento ainda. Toque em + para registrar o primeiro.",
  spaceNotReady: "Não foi possível preparar seu espaço.",
} as const;

export function recordMessage(reason: string): string {
  return RECORD_MESSAGES[reason] ?? APP_MESSAGES.unexpected;
}

// pt-BR texts of the categories (rules.md BR6.x).
export const CATEGORY_MESSAGES: Record<string, string> = {
  "category.nameRequired": "Informe um nome",
  "category.nameTooLong": "Use até 40 caracteres",
  "category.duplicate": "Essa categoria já existe",
  "category.duplicateArchived": "Essa categoria já existe. Ela está arquivada: restaure-a.",
  "category.fixed": "A categoria Outras não pode ser alterada",
  "category.not_found": "Não encontrado.",
  "organizer.not_found": "Não encontrado.",
  input: "Confira os dados e tente de novo.",
};

export const CATEGORY_TOASTS = {
  created: "Categoria criada.",
  renamed: "Categoria renomeada.",
  archived: "Categoria arquivada.",
  restored: "Categoria restaurada.",
} as const;

export function categoryMessage(reason: string): string {
  return CATEGORY_MESSAGES[reason] ?? APP_MESSAGES.unexpected;
}
