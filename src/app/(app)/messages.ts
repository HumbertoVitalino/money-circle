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
  // U4 (rules.md BR14.x–BR17.x). Intent 261206, U1 (BR4.1, AC1.5.2): organizers hold only
  // expenses; the income is the person's, in Perfil > Rendimentos.
  "kind.invalid": "Registre um gasto",
  "kind.expenseOnly": "Aqui você registra só gastos. Sua renda fica em Perfil > Rendimentos.",
  "date.invalid": "Escolha uma data",
  "date.tooFar": "Escolha uma data até 12 meses à frente",
  "date.recurringTooOld": "Um recorrente começa no máximo 12 meses atrás",
  "description.tooLong": "Use até 140 caracteres",
  "description.invalid": "Confira a descrição",
  "installments.count": "Escolha de 2 a 24 parcelas",
  "installments.card": "Escolha um cartão",
  "installments.tooSmall": "Cada parcela precisa ter pelo menos R$ 0,01",
  "installments.expenseOnly": "Só saídas podem ser parceladas",
  "installments.notRecurring": "Um parcelado não se repete todo mês",
  // Intent 261206, U5 (F7, F9, BR3.1): the card of a purchase without installments.
  "card.unusable": "Este cartão não está disponível para você. Escolha outro.",
  "card.notRecurring": "Um gasto que se repete todo mês não vai no cartão",
  "card.invalid": "Escolha um cartão da lista",
  "transaction.not_found": "Este lançamento não existe mais.",
  "transaction.isInstallment": "Edite a compra parcelada inteira.",
  "series.monthBefore": "Escolha um mês a partir do início do recorrente",
  "series.endBeforeStart": "Escolha um mês a partir do início do recorrente",
  "series.not_found": "Este recorrente não existe mais.",
  "month.invalid": "Escolha um mês",
  "undo.expired": "Não dá mais para desfazer. Edite o lançamento.",
  "undo.notAuthor": "Não dá mais para desfazer. Edite o lançamento.",
  // Intent 261206, U3 (BR1.1 to BR1.3, BR4.1; reliability-design.md "Falhas e o que a pessoa
  // vê"). The "splitMode.*" texts of U6 left with the split mark.
  "ownership.notAllowed": "No Pessoal o gasto é todo seu.",
  "ownership.invalid": "Escolha de quem é o gasto",
  "ownership.memberInvalid": "Essa pessoa não está mais no organizador.",
  "confirmation.answered": "Este gasto já foi respondido. Atualize a página.",
  "confirmation.stale": "O gasto mudou depois que você abriu. Confira o valor e responda de novo.",
  "confirmation.answerInvalid": "Confira os dados e tente de novo.",
  "confirmation.revisionInvalid": "Confira os dados e tente de novo.",
  "refused.decisionInvalid": "Escolha o que fazer com o gasto",
  // Intent 261206, U7 (BR2.1, BR2.4; NFR3.54): the "Pago com".
  "benefit.notUsable": "Escolha um benefício seu e ativo.",
  "paidWith.changeFirst": "Troque o Pago com antes de mudar isso.",
};

/** Intent 261206, U3 (NFR7.14): "[nome] não está mais no organizador.", when the name is known. */
export function memberGoneMessage(name: string | null): string {
  return name
    ? `${name} não está mais no organizador.`
    : (RECORD_MESSAGES["ownership.memberInvalid"] as string);
}

/** Intent 261206, U3: the NOT_FOUND of an answer (reliability-design.md). */
export const EXPENSE_NOT_FOUND_MESSAGE = "Gasto não encontrado.";

/** Intent 261206, U3 (BR9.2): the confirmation asked before "Recusar". */
export const REFUSE_CONFIRMATION =
  "Recusar este gasto? Quem lançou vai decidir o que fazer com ele.";

// pt-BR texts of the Divisão (rules.md BR20.x of U6; intent 261206 U1: the income comes from the
// profile, so the Divisão only takes the consent and the visibility). Never an income, a
// proportion or a share.
export const SPLIT_MESSAGES: Record<string, string> = {
  "income.futureMonth": "Escolha um mês até o atual",
  "income.visibility": "Escolha quem vê o valor",
  "income.consentRequired":
    "Aceite usar sua renda nesta Divisão antes de escolher quem vê o valor.",
  "month.invalid": "Escolha um mês",
  "split.unavailable": "A divisão existe só em organizadores com 2 ou mais membros.",
  "organizer.not_found": "Não encontrado.",
  input: "Confira os dados e tente de novo.",
};

export function splitMessage(reason: string): string {
  return SPLIT_MESSAGES[reason] ?? APP_MESSAGES.unexpected;
}

// pt-BR texts of the starting wealth and the welcome (intent 261206, U4; BR1.1, BR2.3). Never the
// value typed.
export const BALANCE_MESSAGES: Record<string, string> = {
  "startingWealth.invalid": "Digite um valor em reais",
  "startingWealth.negative": "O patrimônio não pode ser negativo",
  "startingWealth.tooLarge": "Digite um valor até R$ 99.999.999,99",
  "month.invalid": "Escolha um mês até o atual",
  "month.beforeStart": "Seu saldo começa depois deste mês",
  input: "Confira o valor e tente de novo.",
};

export function balanceMessage(reason: string): string {
  return BALANCE_MESSAGES[reason] ?? APP_MESSAGES.unexpected;
}

export const BALANCE_TOASTS = {
  wealthSaved: "Patrimônio salvo.",
  welcomeDeferred: "Tudo bem. Você pode configurar depois pelo Perfil.",
} as const;

export const SPLIT_TOASTS = {
  consentGiven: "Sua renda do perfil passa a contar nesta Divisão.",
  visibilitySaved: "Preferência salva.",
  consentWithdrawn: "Sua renda não é mais usada neste organizador.",
} as const;

/** U4 (BR14.7): the failure of a send; what was typed stays. */
export const SAVE_FAILED = "Não foi possível salvar. Seu lançamento continua aqui.";

export const LEDGER_TOASTS = {
  undone: "Registro desfeito.",
  saved: "Alterações salvas.",
  deleted: "Lançamento excluído.",
  purchaseDeleted: "Compra excluída.",
  seriesEnded: "Recorrente encerrado.",
  // Intent 261206, U3 (BR9.2).
  confirmed: "Gasto confirmado.",
  refused: "Gasto recusado.",
} as const;

// pt-BR texts of the cards (rules.md BR16.x).
export const CARD_MESSAGES: Record<string, string> = {
  "card.nameRequired": "Informe um nome",
  "card.nameTooLong": "Use até 40 caracteres",
  "card.closingDay": "Informe um dia entre 1 e 31",
  "card.not_found": "Não encontrado.",
  input: "Confira os dados e tente de novo.",
  // Intent 261206, U5 (F4 to F6, F11, F12; BR2.1 to BR6.6). Never a value, a name or a person in
  // a message: what the person may not see stays "Não encontrado." (BR2.2).
  "card.conflict": "Este cartão já tem um convite ou um compartilhamento.",
  "card.invalid": "Não foi possível concluir o pedido. Recarregue a página e tente de novo.",
  "amount.invalid": "Informe um valor entre R$ 0,01 e R$ 99.999.999,99",
  "date.future": "A data não pode ser depois de hoje",
  "idempotency.mismatch": "Este envio já foi feito com outros dados. Recarregue a página.",
  "invoice_payment.not_found": "Não encontrado.",
  "invoice_transfer.not_found": "Não encontrado.",
};

export const CARD_TOASTS = {
  created: "Cartão cadastrado.",
  updated: "Cartão alterado.",
  archived: "Cartão arquivado.",
  restored: "Cartão restaurado.",
  // Intent 261206, U5.
  invited: "Convite enviado.",
  accepted: "Convite aceito.",
  refused: "Convite recusado.",
  cancelled: "Convite cancelado.",
  ended: "Compartilhamento encerrado.",
  left: "Você saiu do cartão.",
  paid: "Pagamento registrado.",
  paymentDeleted: "Pagamento apagado.",
  transferred: "Repasse registrado.",
  transferDeleted: "Repasse apagado.",
} as const;

export function cardMessage(reason: string): string {
  return CARD_MESSAGES[reason] ?? APP_MESSAGES.unexpected;
}

// pt-BR texts of the savings boxes (intent 261206, U6: rules.md BR1.1 to BR1.11). The texts that
// name a value or a date are built by savingsValueMessage and savingsDateMessage, only for the
// screen: a message never reaches the log (NFR7.27).
export const SAVINGS_MESSAGES: Record<string, string> = {
  "name.invalid": "Use de 1 a 40 caracteres.",
  "name.taken": "Você já tem uma caixinha com esse nome.",
  "value.invalid": "Informe um valor entre R$ 0,00 e R$ 99.999.999,99.",
  "amount.invalid": "Informe um valor entre R$ 0,01 e R$ 99.999.999,99.",
  "value.aboveCeiling": "A caixinha passaria de R$ 99.999.999,99.",
  "redeem.aboveValue": "O resgate passa do valor da caixinha.",
  "date.invalid": "Informe uma data válida.",
  "date.outOfRange": "Use uma data entre o início do seu saldo e hoje.",
  "wealth.missing": "Informe seu patrimônio antes de aplicar ou resgatar.",
  "box.archived": "Esta caixinha está arquivada.",
  "box.notEmpty": "Resgate tudo para arquivar.",
  "box.limit": "Você chegou ao limite de 100 caixinhas.",
  "movement.wouldGoNegative":
    "A caixinha ficaria negativa; resgate menos ou atualize o valor antes.",
  "movement.not_found": "Esse movimento já tinha sido apagado.",
  "savings.not_found": "Não encontrado.",
  "idempotency.mismatch": "Este envio já foi feito com outros dados. Recarregue a página.",
  input: "Confira os dados e tente de novo.",
};

export const SAVINGS_TOASTS = {
  created: "Caixinha criada.",
  renamed: "Caixinha renomeada.",
  valueUpdated: "Valor atualizado.",
  archived: "Caixinha arquivada.",
  restored: "Caixinha restaurada.",
  invested: "Aplicação registrada.",
  redeemed: "Resgate registrado.",
  movementDeleted: "Movimento apagado.",
} as const;

export const SAVINGS_TEXTS = {
  empty: "Crie uma caixinha para separar o que você guarda.",
  blockError: "Não foi possível carregar as caixinhas.",
  totalWealth: "Patrimônio total (saldo + caixinhas)",
  wealthHint: "Não conte o que está nas caixinhas: elas entram no patrimônio total.",
  noWealth: "Informe seu patrimônio para aplicar e resgatar: é dele que o saldo começa.",
  archiveHint: "Resgate tudo para arquivar.",
} as const;

export function savingsMessage(reason: string): string {
  return SAVINGS_MESSAGES[reason] ?? APP_MESSAGES.forbidden;
}

/** BR1.6, BR1.10: "A caixinha tem R$ 600,00." and the text of a deletion it cannot undo. */
export function savingsValueMessage(
  reason: "redeem.aboveValue" | "movement.wouldGoNegative",
  currentValueText: string,
): string {
  return reason === "redeem.aboveValue"
    ? `A caixinha tem ${currentValueText}.`
    : `A caixinha tem ${currentValueText}; resgate menos ou atualize o valor antes.`;
}

/** BR1.9: "Use uma data entre 01/09/2026 e hoje." */
export function savingsDateMessage(startDateText: string): string {
  return `Use uma data entre ${startDateText} e hoje.`;
}

// pt-BR texts of the VR/VA benefits (intent 261206, U7: rules.md BR1.1 to BR1.8 and BR2.2). A
// message never reaches the log (NFR7.30).
export const BENEFITS_MESSAGES: Record<string, string> = {
  "kind.invalid": "Escolha VR ou VA.",
  "name.invalid": "Informe um nome de até 40 caracteres.",
  "benefit.kindTaken": "Você já tem um benefício desse tipo.",
  "amount.invalid": "Informe um valor maior que zero, até R$ 99.999.999,99.",
  "date.invalid": "Informe uma data válida.",
  "date.future": "A data não pode ser no futuro.",
  "benefit.archived": "Este benefício está arquivado.",
  "benefit.not_found": "Não encontrado.",
  "benefit.invalid": "Não encontrado.",
  "recharge.not_found": "Recarga não encontrada.",
  "month.invalid": "Escolha um mês.",
  "cursor.invalid": "Confira os dados e tente de novo.",
  "idempotency.invalid": "Algo deu errado. Tente de novo.",
  "idempotency.mismatch": "Este envio já foi feito com outros dados. Recarregue a página.",
  input: "Confira os dados e tente de novo.",
};

export const BENEFITS_TOASTS = {
  created: "Benefício cadastrado.",
  renamed: "Benefício renomeado.",
  archived: "Benefício arquivado.",
  restored: "Benefício restaurado.",
  recharged: "Recarga registrada.",
  rechargeDeleted: "Recarga apagada.",
} as const;

export const BENEFITS_TEXTS = {
  title: "VR/VA",
  empty: "Cadastre seu VR ou VA para acompanhar o saldo.",
  create: "Cadastrar benefício",
  blockError: "Não foi possível carregar os benefícios.",
  usageError: "Não foi possível carregar o uso deste mês.",
  rechargesEmpty: "Nenhuma recarga ainda.",
  rechargesError: "Não foi possível carregar as recargas.",
  archivedTitle: "Arquivados",
  /** BR2.2, F4.2: the sentence of the lock, announced by screen readers. */
  paidWithLock: "Gasto pago com VR/VA é só seu e fica fora da Divisão.",
  paidWithAccount: "Conta ou cartão",
  paidWithLabel: "Pago com",
} as const;

export function benefitsMessage(reason: string): string {
  return BENEFITS_MESSAGES[reason] ?? APP_MESSAGES.forbidden;
}

/** BR1.1, BR1.6: "Você já tem um VR." */
export function kindTakenMessage(kindLabel: "VR" | "VA"): string {
  return `Você já tem um ${kindLabel}.`;
}

/** F7.1: the confirmation of "Arquivar", with the sentence of the series (BR1.6). */
export function archiveBenefitText(name: string): string {
  return `O ${name} sai do Pago com e do painel. Os gastos já pagos com ele continuam marcados. Os gastos recorrentes pagos com ele passam a ser pagos com Conta ou cartão.`;
}

/** F6.2: "Onde gastei o VR em dezembro". */
export function usageTitle(name: string, monthName: string): string {
  return `Onde gastei o ${name} em ${monthName}`;
}

/** F6.3: "12 usos em dezembro". */
export function usageCountText(count: number, monthName: string): string {
  return `${count} ${count === 1 ? "uso" : "usos"} em ${monthName}`;
}

/** F3.2: "Apagar a recarga de R$ 800,00 de 05/12?" */
export function deleteRechargeText(amountText: string, dayMonthText: string): string {
  return `Apagar a recarga de ${amountText} de ${dayMonthText}?`;
}

/** BR1.5: "Seu saldo de dezembro vai ficar negativo em R$ 200,00." */
export function negativeBalanceNotice(monthName: string, amountText: string): string {
  return `Seu saldo de ${monthName} vai ficar negativo em ${amountText}.`;
}

/** F6: "A caixinha perde R$ 500,00 e o saldo de dezembro sobe R$ 500,00." */
export function deleteMovementEffect(
  effect: { box: "loses" | "gains"; balance: "rises" | "falls" },
  amountText: string,
  monthName: string,
): string {
  const box = effect.box === "loses" ? "perde" : "ganha";
  const balance = effect.balance === "rises" ? "sobe" : "desce";
  return `A caixinha ${box} ${amountText} e o saldo de ${monthName} ${balance} ${amountText}.`;
}

export const APP_MESSAGES = {
  recorded: "Gasto registrado.",
  unexpected: "Algo deu errado. Tente de novo.",
  signedOut: "Sua sessão terminou. Entre de novo.",
  // U7 (BR21.22): the device session was revoked while the page was open.
  sessionEnded: "Sua sessão terminou. Entre de novo para continuar.",
  // U7 (BR21.4, BR21.22): a new version of the texts was published while the page was open.
  acceptancePending:
    "Atualizamos a política de privacidade ou os termos de uso. Recarregue a página para ler e aceitar antes de continuar.",
  forbidden: "Não foi possível concluir o pedido. Recarregue a página e tente de novo.",
  notFound: "Não encontrado.",
  loadFailed: "Não foi possível carregar.",
  // Intent 261214, U4 (FR7.2, mockups.md "Estado vazio"): under "Nada por aqui ainda.".
  empty: "Que tal registrar o primeiro gasto?",
  spaceNotReady: "Não foi possível preparar seu organizador.",
} as const;

export function recordMessage(reason: string): string {
  return RECORD_MESSAGES[reason] ?? APP_MESSAGES.unexpected;
}

// pt-BR texts of Perfil > Rendimentos (intent 261206, U1: rules.md BR1.1–BR1.8, R3 of the refined
// mockups). Never a value nor a source name in a message.
export const INCOME_SOURCE_MESSAGES: Record<string, string> = {
  "incomeSource.name": "Informe um nome de até 60 caracteres",
  "incomeSource.amount": "Informe um valor entre R$ 0,01 e R$ 9.999.999,99",
  "incomeSource.startMonth": "Escolha um mês entre janeiro de 2000 e o mês atual",
  "incomeSource.limit": "Você chegou ao limite de 20 fontes. Encerre ou exclua uma antes.",
  "incomeSource.endMonth": "Escolha um mês depois do início da fonte",
  "incomeSource.ended": "Esta fonte já foi encerrada. Para um valor novo, adicione outra fonte.",
  "incomeSource.not_found": "Esta fonte não existe mais.",
  // U2 (rules.md BR1.1, BR1.2, BR1.8, BR2.1–BR2.5).
  "adjustment.amount": "Informe um valor entre R$ 0,00 e R$ 9.999.999,99",
  "adjustment.month": "Escolha um mês em que a fonte vale, até o mês atual",
  "adjustment.source": "Confira as fontes e tente de novo.",
  "adjustment.lines": "Confira os dados e tente de novo.",
  "oneOff.date": "Escolha uma data entre 01/01/2000 e hoje",
  "oneOff.amount": "Informe um valor entre R$ 0,01 e R$ 9.999.999,99",
  "oneOff.description": "Informe uma descrição de até 140 caracteres",
  "oneOff.key": "Confira os dados e tente de novo.",
  "oneOff.not_found": "Esta entrada não existe mais.",
  input: "Confira os dados e tente de novo.",
};

export function incomeSourceMessage(reason: string): string {
  return INCOME_SOURCE_MESSAGES[reason] ?? APP_MESSAGES.unexpected;
}

export const INCOME_SOURCE_TOASTS = {
  created: "Fonte adicionada.",
  changed: "Valor alterado a partir deste mês.",
  ended: "Fonte encerrada.",
  deleted: "Fonte excluída.",
} as const;

// U2 (functional-spec F2, F4, F5): the messages after R4 and R5. `month` is the month's name.
export const MONTH_INCOME_TOASTS = {
  saved: (month: string) => `Entradas de ${month} salvas.`,
  oneOffAdded: "Entrada lançada.",
  oneOffAddedIn: (month: string) => `Entrada lançada em ${month}.`,
  oneOffRemoved: "Entrada excluída.",
} as const;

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

// pt-BR texts of the shared organizers (rules.md BR9.x–BR13.x of U3).
export const ORGANIZER_MESSAGES: Record<string, string> = {
  "organizer.nameRequired": "Dê um nome ao organizador",
  "organizer.nameTooLong": "Use até 60 caracteres",
  "organizer.not_found": "Não encontrado.",
  "organizer.personal": "O Pessoal não é compartilhado.",
  "membership.ownerOnly": "Só a dona do organizador pode fazer isso.",
  "membership.ownerCannotLeave": "Para sair, apague o organizador.",
  "membership.cannotRemoveSelf": "Para sair, apague o organizador.",
  "membership.not_found": "Não encontrado.",
  "invitation.emailInvalid": "Informe um email válido",
  "invitation.alreadyMember": "Esse email já participa deste organizador",
  "invitation.limitReached": "Você enviou muitos convites hoje. Tente de novo amanhã.",
  "invitation.resendTooSoon": "Espere alguns minutos para reenviar.",
  "invitation.not_found": "Este convite não existe mais.",
  input: "Confira os dados e tente de novo.",
};

export function organizerMessage(reason: string): string {
  return ORGANIZER_MESSAGES[reason] ?? APP_MESSAGES.unexpected;
}

/** BR10.1: "ana@email.com já participa deste organizador". */
export function alreadyMemberMessage(email: string): string {
  return `${email} já participa deste organizador`;
}

export const ORGANIZER_TEXTS = {
  emptySwitcher: "Crie um organizador para organizar o dinheiro com outras pessoas.",
  switcherFailed: "Não foi possível carregar seus organizadores.",
  createOrganizer: "Criar organizador",
  inviteSent: (email: string) => `Convite enviado para ${email}`,
  /** BR10.7 */
  inviteEmailFailed: "O convite foi criado, mas o email não foi enviado. Tente reenviar.",
  // Intent 261220 (FR3.2 to FR3.6): the result of a sending, with the link to share.
  inviteEmailFailedShare: "O convite foi criado, mas o email não saiu. Mande o link para a pessoa.",
  inviteShareHint: "Se preferir, mande também o link por mensagem.",
  inviteEnterWith: (email: string) => `A pessoa precisa entrar com ${email}.`,
  inviteOldLink: "O link anterior deixou de valer. Use este novo.",
  inviteCopied: "Link copiado. Agora é só colar na conversa.",
  inviteCancelled: "Convite cancelado.",
  memberRemoved: (name: string) => `${name} não participa mais deste organizador.`,
} as const;

/** BR10.4, BR10.5: the screens of a link that cannot be accepted. */
export const INVITATION_NOTICES = {
  expired: "Este convite expirou. Peça um novo para quem convidou você.",
  not_found: "Este convite não vale mais. Peça um novo para quem convidou você.",
  rate_limited: "Muitas tentativas. Tente de novo em alguns minutos.",
  otherEmail: (email: string) => `Este convite foi enviado para ${email}`,
} as const;

/** T12: "Você e Ana estão neste organizador." */
export function membersSentence(otherNames: readonly string[]): string {
  if (otherNames.length === 0) return "Só você está neste organizador.";
  if (otherNames.length === 1) return `Você e ${otherNames[0]} estão neste organizador.`;
  const head = otherNames.slice(0, -1).join(", ");
  return `Você, ${head} e ${otherNames.at(-1)} estão neste organizador.`;
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** BR12.1: "Apagar Casa? Isso apaga 42 lançamentos e tira o acesso de 2 membros." */
export function deleteImpactText(
  organizerName: string,
  impact: { transactionCount: number; memberCount: number },
): { title: string; impact: string } {
  return {
    title: `Apagar ${organizerName}?`,
    impact: `Isso apaga ${plural(impact.transactionCount, "lançamento", "lançamentos")} e tira o acesso de ${plural(impact.memberCount, "membro", "membros")}.`,
  };
}

/** "dd/mm" in Brasília. */
export function dayMonth(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(iso));
}

/** Intent 261220 (FR5.3, FR6.1): "Convite enviado para ana@email.com, vale até 27/11". */
export function invitationStatus(invitation: { email: string; expiresAt: string }): string {
  return `Convite enviado para ${invitation.email}, vale até ${dayMonth(invitation.expiresAt)}`;
}

/** T12: "convite enviado em 20/11, expira em 27/11". */
export function invitationDates(sentAt: string, expiresAt: string): string {
  return `convite enviado em ${dayMonth(sentAt)}, expira em ${dayMonth(expiresAt)}`;
}
