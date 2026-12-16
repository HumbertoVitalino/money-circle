# Regras de negócio — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- `inception/requirements-analysis/requirements.md` (requirements): FR6, FR7.3, FR8.6, FR8.8, FR10 a FR13, FR17, NFR2, NFR3, NFR6 e NFR7, com as premissas do Pessoal da convidada, do fim automático do compartilhamento e da compra aguardando confirmação;
- `inception/user-stories/stories.md` (stories): US4.1 a US4.6 e a parte de U5 em US7.1 e US7.2;
- `inception/units-generation/unit-of-work.md` (unit-of-work) e `unit-of-work-story-map.md` (unit-of-work-story-map);
- `inception/domain-design/components.md` (components) e `decisions.md`: ADR-013, ADR-014 e ADR-018;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 2, 6, 10, 12 e 13;
- `inception/refined-mockups/mockups.md`: R1, R7, R9, R10, R11 e R12;
- respostas Q1 a Q5 de `functional-design-questions.md`.

O bloco abaixo é a fonte da verdade das regras de U5. As regras de U1 a U4 continuam valendo: "de quem é", confirmação, Divisão e saldo. U5 acrescenta o cartão a elas.

```yaml
rules:
  # BR1 — Cartões (Cards)
  - id: BR1.1
    statement: Os cartões ficam numa seção "Cartões" do painel, e o Perfil não tem mais a lista de cartões.
    category: policy
    applies_to: Card
    trigger: abrir o painel ou o Perfil depois da entrega da fatia 2
    logic: SE a fatia 2 foi entregue ENTÃO o painel mostra o bloco "Cartões" e a tela R10; Perfil > Cartões deixa de existir e leva a R10
    violation: nenhuma; é a forma da tela
    source: FR10.1; FR8.8; AC4.1.1
  - id: BR1.2
    statement: O dono cria, renomeia, muda o dia de fechamento, arquiva e restaura os próprios cartões, com nome de 1 a 40 caracteres e fechamento de 1 a 31.
    category: validation
    applies_to: Card.name, Card.closingDay
    trigger: criar ou mudar um cartão
    logic: SE o nome, sem espaços nas pontas, tem de 1 a 40 caracteres E o fechamento é inteiro de 1 a 31 ENTÃO grava; SENÃO recusa
    violation: VALIDATION no campo, mantendo o que foi digitado
    source: FR10.2; AC4.1.2
  - id: BR1.3
    statement: Só o dono muda o cartão; a convidada só o vê e o usa.
    category: authorization
    applies_to: Card
    trigger: renomear, mudar o fechamento, arquivar ou restaurar
    logic: SE quem pede não é o dono ENTÃO recusa
    violation: NOT_FOUND, sem dizer se o cartão existe
    source: FR10.2; FR11.4; NFR2
  - id: BR1.4
    statement: Um cartão arquivado não é oferecido para compras novas, para o dono nem para a convidada; as compras já lançadas continuam, e o compartilhamento não acaba.
    category: policy
    applies_to: Card.archivedAt, CardShare
    trigger: arquivar um cartão
    logic: SE o cartão está arquivado ENTÃO o registro rápido não o oferece e o servidor recusa compra nova nele; faturas, pagamentos e repasses continuam visíveis aos dois; restaurar vale para os dois
    violation: VALIDATION "Este cartão está arquivado" ao tentar lançar
    source: FR10.2; AC4.1.3; Q4
  - id: BR1.5
    statement: Mudar o dia de fechamento vale para as compras lançadas depois da mudança; as faturas já lançadas não mudam.
    category: calculation
    applies_to: Card.closingDay, Expense.closingDayUsed
    trigger: mudar o fechamento
    logic: cada compra guarda o fechamento usado ao ser lançada; mudar o cartão não recalcula invoiceMonth de compras existentes
    violation: nenhuma
    source: FR10.2; FR13.1; AC4.1.2

  # BR2 — Compartilhamento (Cards)
  - id: BR2.1
    statement: O dono convida para um cartão só uma pessoa que divide com ele um organizador compartilhado ativo.
    category: authorization
    applies_to: CardShare
    trigger: convidar
    logic: SE a pessoa convidada não é membro ativo de nenhum organizador compartilhado em que o dono também é membro ativo, OU é o próprio dono, ENTÃO recusa; a lista do diálogo mostra só as pessoas elegíveis
    violation: NOT_FOUND, sem dizer se a pessoa existe; a tela mostra "Para compartilhar, divida um organizador com a pessoa primeiro." quando ninguém é elegível
    source: FR11.1; AC4.2.1; AC4.2.2
  - id: BR2.2
    statement: Um cartão tem no máximo um convite pendente ou um compartilhamento ativo.
    category: constraint
    applies_to: CardShare.status
    trigger: convidar
    logic: SE o cartão já tem um CardShare invited ou active ENTÃO recusa
    violation: CONFLICT
    source: FR11.1; contrato 6
  - id: BR2.3
    statement: A convidada aceita ou recusa o convite no painel, em Pendências; o convite não vence.
    category: policy
    applies_to: CardShare.status
    trigger: responder ao convite
    logic: SE quem responde é a convidada E o convite está invited ENTÃO aceitar leva a active e recusar leva a refused; SE o convite já não está invited ENTÃO recusa
    violation: NOT_FOUND para quem não é a convidada; CONFLICT para convite já respondido ou cancelado
    source: FR11.2; FR8.6; AC4.2.3; AC4.2.4
  - id: BR2.4
    statement: O dono pode cancelar um convite ainda sem resposta; um convite recusado ou cancelado deixa a pessoa elegível de novo.
    category: policy
    applies_to: CardShare.status
    trigger: cancelar o convite
    logic: SE quem pede é o dono E o convite está invited ENTÃO leva a cancelled
    violation: NOT_FOUND para quem não é o dono
    source: R11; FR11.3
  - id: BR2.5
    statement: O dono pode parar de compartilhar e a convidada pode sair; depois disso a convidada não vê mais o cartão, as faturas, os pagamentos nem os repasses, e as compras continuam onde estão.
    category: policy
    applies_to: CardShare.status
    trigger: parar de compartilhar ou sair
    logic: SE o compartilhamento está active E quem pede é o dono ou a convidada ENTÃO leva a ended com o motivo owner-stopped ou guest-left; as compras dos organizadores não mudam
    violation: NOT_FOUND para outra pessoa
    source: FR11.3; AC4.2.5
  - id: BR2.6
    statement: O compartilhamento termina sozinho quando o dono e a convidada deixam de dividir qualquer organizador compartilhado ativo.
    category: policy
    applies_to: CardShare.status
    trigger: MembershipEnded de qualquer um dos dois
    logic: SE depois da saída o dono e a convidada não são mais membros ativos de um mesmo organizador compartilhado ENTÃO o CardShare active ou invited vai a ended (no-shared-organizer) ou cancelled, na mesma transação da saída
    violation: nenhuma
    source: premissa do fim do compartilhamento; AC4.2.6; contrato 10

  # BR3 — Compra no cartão (Ledger, com a permissão do Cards)
  - id: BR3.1
    statement: Podem lançar compra no cartão o dono e a convidada de um compartilhamento ativo, em qualquer organizador de que participam, inclusive o próprio Pessoal.
    category: authorization
    applies_to: Expense.cardId
    trigger: lançar ou mudar uma compra com cartão
    logic: SE quem lança não é o dono nem a convidada de um compartilhamento active do cartão, OU o cartão está arquivado, ENTÃO recusa
    violation: NOT_FOUND para o cartão; o registro rápido só oferece os cartões que a pessoa pode usar
    source: FR11.4; AC4.3.1; contrato 6 (canUseCard)
  - id: BR3.2
    statement: Cada compra no cartão pertence a um organizador e segue a regra de "de quem é" desse organizador.
    category: policy
    applies_to: Expense.ownership
    trigger: lançar uma compra com cartão
    logic: o cartão não muda a regra de "de quem é" nem a confirmação de U3 (ADR-014)
    violation: as mesmas de U3
    source: FR11.4; FR6
  - id: BR3.3
    statement: O mês da fatura de uma compra é o mês da data dela quando o dia é até o fechamento efetivo daquele mês, e o mês seguinte quando passa; numa compra parcelada, cada parcela cai num mês seguido.
    category: calculation
    applies_to: Expense.invoiceMonth
    trigger: lançar ou mudar a data, o cartão ou o parcelamento de uma compra
    logic: fechamento efetivo = o fechamento do cartão, ou o último dia do mês quando o mês é mais curto; SE dia da data <= fechamento efetivo ENTÃO invoiceMonth = mês da data SENÃO o mês seguinte; a parcela n cai no primeiro mês da fatura + (n − 1)
    violation: nenhuma; é calculado, nunca informado pela pessoa
    source: FR13.1; AC4.3.3; AC4.5.1
  - id: BR3.4
    statement: Uma compra no cartão conta no saldo, na Divisão e nos totais do mês da fatura, e não no mês da data; a cota de cada um é a da Divisão do organizador nesse mês.
    category: calculation
    applies_to: Expense, ShareInputV2.month
    trigger: ler o saldo, a Divisão ou os totais de um mês
    logic: SE a compra tem invoiceMonth ENTÃO o mês em que ela conta é invoiceMonth SENÃO o mês da data; a cota usada é a da Divisão do organizador no mês em que ela conta (congelada, quando o mês já foi congelado)
    violation: nenhuma
    source: FR7.3; AC4.3.2; contrato 2
  - id: BR3.5
    statement: Quem saiu de um organizador responde pelas compras no cartão desse organizador só até o mês da saída, contado pelo mês da fatura; uma compra cuja fatura cai depois da saída fica com quem ficou.
    category: calculation
    applies_to: Expense.invoiceMonth, ShareInputV2
    trigger: ler o saldo, a Divisão ou a parte da convidada de um mês
    logic: a janela de U4 (private.my_membership_windows, até ended_month de app.membership_exit, com a Divisão congelada na saída) é aplicada ao mês em que a compra conta, que é invoiceMonth; SE invoiceMonth > mês da saída ENTÃO a compra conta zero para quem saiu e entra na Divisão daquele mês entre os membros ativos, como qualquer gasto do organizador naquele mês; um "Só de [quem saiu]" ainda aguardando já foi recusado na saída (U3)
    violation: nenhuma
    source: contract-summary, pergunta aberta 2 (`ShareInputV2.month`), respondida aqui; U4 BR3.3; ADR-012
  - id: BR3.6
    statement: Quando o cartão é apagado na exclusão de conta do dono, as compras perdem o cartão e continuam contando no mesmo mês da fatura.
    category: calculation
    applies_to: Expense.cardId, Expense.invoiceMonth
    trigger: AccountDeleted do dono do cartão
    logic: card_id vira vazio (ON DELETE SET NULL); closing_day_used e invoice_month ficam; o mês em que a compra conta não muda, então nenhum saldo é invalidado
    violation: nenhuma
    source: FR17.2; ADR-018; BR8.2

  # BR4 — Fatura (função restrita do contrato 13)
  - id: BR4.1
    statement: A fatura de um cartão num mês reúne todas as compras com aquele cartão e aquele mês da fatura, em todos os organizadores, inclusive as aguardando confirmação e as recusadas ainda não decididas.
    category: calculation
    applies_to: Invoice.totalCents
    trigger: abrir a fatura
    logic: totalCents = soma de amountCents das compras com cardId e invoiceMonth; uma compra apagada sai da fatura
    violation: nenhuma
    source: FR13.1; premissa da compra aguardando; AC4.3.4; AC4.5.1
  - id: BR4.2
    statement: Na fatura, cada um vê em detalhe as compras dos organizadores compartilhados de que é membro ativo e as do próprio Pessoal; todo o resto aparece numa linha só somada.
    category: authorization
    applies_to: Invoice.visibleItems, Invoice.notVisibleSumCents
    trigger: abrir a fatura
    logic: SE a compra está num organizador compartilhado em que quem lê é membro ativo, OU no Pessoal de quem lê, ENTÃO vai para visibleItems; SENÃO entra só em notVisibleSumCents
    violation: nenhuma
    source: FR12.1; premissa do Pessoal da convidada; AC4.4.1; AC4.4.3
  - id: BR4.3
    statement: Nenhuma resposta do servidor leva descrição, categoria, data, organizador, valor por compra ou contagem das compras somadas.
    category: constraint
    applies_to: Invoice.notVisibleSumCents
    trigger: qualquer leitura da fatura
    logic: a função restrita devolve só a soma; a RLS do Ledger continua impedindo a leitura direta; nenhum campo da resposta (inclusive waitingOrganizers, BR6.2) nomeia ou identifica um organizador de que quem lê não é membro ativo
    violation: nenhuma; é garantido no banco
    source: FR12.2; AC4.4.2; NFR2
  - id: BR4.4
    statement: O dono lê a fatura sempre, com ou sem compartilhamento; a convidada só enquanto o compartilhamento dela está ativo; convite pendente, recusado, cancelado ou encerrado não lê nada.
    category: authorization
    applies_to: Invoice
    trigger: abrir a fatura
    logic: SE quem lê é o dono ENTÃO lê; SE é a convidada de um CardShare active ENTÃO lê; SENÃO recusa
    violation: NOT_FOUND
    source: FR11.3; AC4.2.4; AC4.2.5; contrato 13
  - id: BR4.6
    statement: Cada compra visível da fatura vem com o organizador, o "de quem é" com o nome da pessoa nomeada e a situação da confirmação; nada disso vem para as compras somadas.
    category: constraint
    applies_to: Invoice.visibleItems
    trigger: abrir a fatura
    logic: visibleItems leva transactionId, occurredOn, description, categoryId, amountCents, installment, organizerId, organizerName, organizerKind (personal ou shared), ownership, ownerDisplayName (só em member) e confirmationStatus; quem lê é membro ativo desses organizadores, então os nomes já lhe são visíveis
    violation: nenhuma
    source: R12; FR12.1; contratos 6 e 13
  - id: BR4.5
    statement: A situação da fatura é "em aberto" sem pagamento, "paga em parte" quando os pagamentos somam menos que o total, e "paga" quando somam o total ou mais; é sempre dita em texto.
    category: calculation
    applies_to: Invoice.status
    trigger: abrir a fatura
    logic: SE paidCents = 0 ENTÃO open; SE 0 < paidCents < totalCents ENTÃO partially-paid; SE paidCents >= totalCents ENTÃO paid
    violation: nenhuma
    source: FR13.2; AC4.5.2 a AC4.5.5; NFR6

  # BR5 — Pagamento (Cards)
  - id: BR5.1
    statement: Só o dono lança o pagamento da fatura, com valor e data; a convidada vê os pagamentos e a situação.
    category: authorization
    applies_to: InvoicePayment
    trigger: lançar um pagamento
    logic: SE quem lança não é o dono ENTÃO recusa; o valor é inteiro de 1 a 9.999.999.999 centavos e a data não é no futuro
    violation: NOT_FOUND para quem não é o dono; VALIDATION no campo
    source: FR13.3; Q2
  - id: BR5.2
    statement: Um pagamento maior que o que falta pagar é aceito, com o aviso "O pagamento passa do total em R$ X".
    category: policy
    applies_to: InvoicePayment.amountCents
    trigger: lançar um pagamento
    logic: SE paidCents + amountCents > totalCents ENTÃO grava e mostra o aviso com a diferença
    violation: nenhuma
    source: R12; FR13.2
  - id: BR5.3
    statement: Um pagamento lançado errado é apagado pelo dono e lançado de novo; não há edição.
    category: policy
    applies_to: InvoicePayment
    trigger: apagar um pagamento
    logic: SE quem apaga é o dono ENTÃO apaga, com confirmação; a situação é recalculada na próxima leitura
    violation: NOT_FOUND para outra pessoa
    source: Q3
  - id: BR5.4
    statement: Juros não são calculados; quem quiser os lança como um gasto.
    category: policy
    applies_to: Invoice
    trigger: lançar um pagamento
    logic: o formulário mostra "Juros não são calculados. Se houver, lance como um gasto."
    violation: nenhuma
    source: FR13.5; AC4.5.6

  # BR6 — Parte da convidada e repasse (Cards)
  - id: BR6.1
    statement: A parte da convidada na fatura é a soma, nas compras daquela fatura, das compras do Pessoal dela, das compras que ela lançou em organizadores de que o dono não é membro ativo (inteiras) e, nos outros organizadores, da cota dela nos gastos Divididos e dos gastos "Só de [ela]" confirmados. Revisto em 2026-12-09, por decisão da pessoa na revisão 1 do desenho não funcional (opção "A. Inteira para Ana").
    category: calculation
    applies_to: Invoice.guestShareCents
    trigger: abrir a fatura
    logic: a convidada é a do CardShare active; compras de organizadores de que ela saiu antes do invoiceMonth contam zero (BR3.5); para cada outra compra da fatura, nesta ordem - (1) compra do Pessoal dela conta inteira; (2) SE o dono do cartão não é membro ativo do organizador da compra no momento da leitura (o mesmo critério que decide o que o dono vê em detalhe, BR4.2) E foi ela quem lançou a compra ENTÃO a compra conta inteira, qualquer que seja o "de quem é" e a confirmação, e ela acerta com os outros membros pela Divisão daquele organizador; (3) nos demais casos, a compra Dividida conta pela cota dela na Divisão do organizador no invoiceMonth (congelada quando houver, BR3.4), "Só de [ela]" confirmado (ou lançado por ela como só dela) conta inteiro, e aguardando, recusado e "Só de [outra pessoa]" contam zero; sem CardShare active, guestShareCents é zero e a fatura não mostra o bloco da parte
    violation: nenhuma
    source: FR13.4; Q1; AC4.3.2; AC4.6.1; decisão de 2026-12-09 na revisão 1 do desenho não funcional (a parte não pode revelar ao dono a proporção da Divisão de um organizador que ele não vê, e o dono não fica com a cota de outro membro)
  - id: BR6.2
    statement: Quando a Divisão de um organizador no mês da fatura ainda espera, a cota da convidada nas compras Divididas dele fica fora da parte, e a fatura diz que a parte é parcial, sem nomear organizador que quem lê não vê.
    category: calculation
    applies_to: Invoice.guestShareCents, Invoice.guestSharePartial, Invoice.waitingOrganizers
    trigger: abrir a fatura
    logic: SE a Divisão do organizador no invoiceMonth está waiting ENTÃO a compra que entraria pela cota (BR6.1, passo 3) não entra na parte e guestSharePartial é verdadeiro; as compras que contam inteiras (BR6.1, passos 1 e 2) não dependem da Divisão; waitingOrganizers traz só os organizadores em espera em que quem lê é membro ativo; a tela mostra "Parte parcial: a Divisão de [nomes] ainda espera" quando a lista não está vazia, e "Parte parcial: uma Divisão ainda espera" quando está
    violation: nenhuma
    source: FR13.4; premissa da Divisão em espera (U4); contrato 13 (never which other organizers exist)
  - id: BR6.3
    statement: Qualquer um dos dois lança um repasse ligado à fatura, com valor e data, e o outro vê o registro com quem lançou.
    category: authorization
    applies_to: InvoiceTransfer
    trigger: lançar um repasse
    logic: SE quem lança é o dono ou a convidada de um CardShare active ENTÃO grava com recordedByPersonId; valor inteiro de 1 a 9.999.999.999 centavos; data não no futuro
    violation: NOT_FOUND para outra pessoa; VALIDATION no campo
    source: FR13.4; AC4.6.2; AC4.6.3
  - id: BR6.4
    statement: A fatura mostra a parte da convidada, quanto já foi repassado e quanto falta.
    category: calculation
    applies_to: Invoice.transferredCents
    trigger: abrir a fatura
    logic: transferredCents = soma dos repasses da fatura cujo guestPersonId é a convidada do CardShare active; falta = guestShareCents − transferredCents, nunca menor que zero na tela; sem CardShare active, transferredCents é zero, e o dono vê os repasses de convidadas anteriores só como histórico, com data, valor e quem registrou
    violation: nenhuma
    source: FR13.4; AC4.6.2
  - id: BR6.5
    statement: Um repasse maior que o que falta é aceito, com o aviso "O repasse passa do que falta em R$ X".
    category: policy
    applies_to: InvoiceTransfer.amountCents
    trigger: lançar um repasse
    logic: SE transferredCents + amountCents > guestShareCents ENTÃO grava e mostra o aviso com a diferença
    violation: nenhuma
    source: Q5
  - id: BR6.6
    statement: Quem lançou um repasse pode apagá-lo e lançar de novo; não há edição.
    category: policy
    applies_to: InvoiceTransfer
    trigger: apagar um repasse
    logic: SE quem apaga é quem lançou ENTÃO apaga, com confirmação
    violation: NOT_FOUND para o outro
    source: Q3

  # BR7 — Saldo (PersonalBalance)
  - id: BR7.1
    statement: Pagamento e repasse nunca mudam o saldo de ninguém; a compra no cartão já conta no saldo pelo mês da fatura.
    category: policy
    applies_to: InvoicePayment, InvoiceTransfer
    trigger: lançar ou apagar um pagamento ou repasse
    logic: o PersonalBalance não lê pagamentos nem repasses; o resumo guardado (ADR-012) não é invalidado por eles
    violation: nenhuma
    source: FR13.3; FR13.4; AC4.5.3; AC4.6.4; D-12
  - id: BR7.2
    statement: Mudar o cartão, a data ou o parcelamento de uma compra invalida o saldo a partir do menor entre o mês da fatura antigo e o novo.
    category: calculation
    applies_to: Expense.invoiceMonth
    trigger: lançar, mudar ou apagar uma compra com cartão
    logic: a invalidação de U4 passa a usar invoiceMonth no lugar da data para compras com cartão
    violation: nenhuma
    source: FR7.3; NFR9; ADR-012

  # BR8 — Privacidade e exclusão
  - id: BR8.1
    statement: Os dados do Cards são lidos só por quem tem direito: o dono lê o que é dele; a convidada de um compartilhamento ativo lê o cartão, os pagamentos e os repasses; um não membro, um convite pendente e um compartilhamento encerrado não leem nada.
    category: authorization
    applies_to: Card, CardShare, InvoicePayment, InvoiceTransfer
    trigger: qualquer leitura
    logic: RLS ligada e forçada em toda tabela nova; escrita só pelas funções e casos de uso do Cards
    violation: nenhuma linha devolvida
    source: FR17.1; NFR2; US7.1; AC7.1.1
  - id: BR8.2
    statement: Na exclusão de conta, o Cards encerra os compartilhamentos da pessoa e apaga os cartões dela, com os pagamentos e repasses desses cartões, na ordem fixa do ADR-018.
    category: policy
    applies_to: Card, CardShare, InvoicePayment, InvoiceTransfer
    trigger: AccountDeleted
    logic: os CardShare em que a pessoa é convidada vão a ended (account-deleted) e perdem a referência a ela; os cartões dela, com compartilhamentos, pagamentos e repasses, são apagados; as compras nos organizadores ficam sem cartão, como hoje nas parcelas, e continuam no mesmo mês da fatura (BR3.6)
    violation: uma falha desfaz a exclusão inteira
    source: FR17.2; US7.2; AC7.2.1; AC7.2.2; ADR-018
  - id: BR8.3
    statement: Registros, eventos e métricas do Cards levam só códigos e identificadores, nunca valores, nomes de cartão, descrições ou emails.
    category: constraint
    applies_to: registros do Cards
    trigger: qualquer ação do Cards
    logic: o registrador aceita só as rotas e os campos do Cards na lista fechada
    violation: nenhuma
    source: NFR7; AC7.1.4
```

## Resumo

| Grupo | Regras | Do que trata |
|---|---|---|
| Cartões | BR1.1 a BR1.5 | seção no painel, cadastro, arquivar sem encerrar, fechamento só para compras novas |
| Compartilhamento | BR2.1 a BR2.6 | quem pode ser convidada, um por cartão, aceite, cancelamento, saída e fim automático |
| Compra no cartão | BR3.1 a BR3.6 | quem usa o cartão, "de quem é", mês da fatura, o mês em que a compra conta, quem saiu do organizador e cartão apagado |
| Fatura | BR4.1 a BR4.6 | total, o que cada um vê, o Pessoal do outro só somado, quem lê, a situação e os campos de cada compra visível |
| Pagamento | BR5.1 a BR5.4 | só o dono lança, pagamento acima do total, apagar e lançar de novo, juros |
| Parte e repasse | BR6.1 a BR6.6 | parte da convidada ativa com o Pessoal dela e, inteiras, as compras dela em organizador sem o dono (revisto em 2026-12-09), Divisão em espera sem nomear organizador oculto, repasse pelos dois, falta só da convidada ativa e aviso |
| Saldo | BR7.1 a BR7.2 | pagamento e repasse fora do saldo; invalidação pelo mês da fatura |
| Privacidade e exclusão | BR8.1 a BR8.3 | RLS, exclusão de conta e registros sem valores |
