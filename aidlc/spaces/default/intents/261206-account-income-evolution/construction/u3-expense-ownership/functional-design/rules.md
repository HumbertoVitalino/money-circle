# Regras de negócio — U3 ("de quem é" e confirmação)

**Entradas:**
- `inception/requirements-analysis/requirements.md` (requirements): FR6.1 a FR6.8, FR4.3, FR9 e a premissa sobre parcelas e séries;
- `inception/user-stories/stories.md` (stories): US2.1, US2.2, US2.3 e a parte de U3 em US7.1;
- `inception/units-generation/unit-of-work.md` (unit-of-work) e `unit-of-work-story-map.md` (unit-of-work-story-map);
- `inception/domain-design/components.md` (components) e `decisions.md`: ADR-014;
- `inception/contract-design/contract-summary.md` (contract-summary): contratos 2, 11 e 12;
- `inception/refined-mockups/mockups.md` (R9) e `interaction-spec.md`: `OwnershipChoice` e as marcas de `TransactionRow`;
- respostas Q1 a Q3 de `functional-design-questions.md`.

O bloco abaixo é a fonte da verdade das regras de U3. As regras de edição, exclusão, séries e parcelas que já existem continuam valendo, salvo onde está dito.

```yaml
rules:
  # BR1 — Escolher de quem é (Ledger)
  - id: BR1.1
    statement: Num organizador compartilhado, todo gasto tem uma das três escolhas, Dividida, Só minha ou Só de [nome], e o registro rápido começa em Dividida.
    category: policy
    applies_to: Transaction.ownership
    trigger: registrar ou editar um gasto num organizador compartilhado
    logic: SE o organizador é compartilhado ENTÃO ownership é obrigatório (split, author ou member) E o registro rápido abre com split
    violation: VALIDATION no campo "De quem é"
    source: FR6.1; AC2.1.1
  - id: BR1.2
    statement: No organizador Pessoal não há escolha, e o gasto é 100% da pessoa.
    category: validation
    applies_to: Transaction.ownership
    trigger: registrar ou editar um gasto no Pessoal
    logic: SE o organizador é pessoal E ownership não é vazio ENTÃO recusa; a tela não mostra o grupo
    violation: VALIDATION com o código ownership.notAllowed
    source: FR6.1; AC2.1.4
  - id: BR1.3
    statement: Só de [nome] nomeia uma participação ativa do mesmo organizador, diferente da de quem lançou.
    category: validation
    applies_to: Transaction.ownerMembershipId
    trigger: gravar um gasto com ownership member, quando ownership ou ownerMembershipId mudam
    logic: >
      "Quem lançou" é sempre authorMembershipId do gasto, que nunca muda com uma edição. SE
      ownerMembershipId falta, não é ativo, é de outro organizador ou é authorMembershipId ENTÃO
      recusa; nomear quem lançou é sempre ownership author. Um gasto já gravado cuja participação
      nomeada encerrou continua válido. Com três ou mais membros ativos a tela lista os outros
      membros ativos
    violation: VALIDATION com o código ownership.memberInvalid
    source: FR6.1; AC2.1.5; contrato 12
  - id: BR1.4
    statement: As opções da tela são ditas do ponto de vista de quem está gravando.
    category: policy
    applies_to: OwnershipChoice
    trigger: abrir o registro rápido ou a edição
    logic: >
      Para quem lançou: Dividida (split), Só minha (author) e Só de [outro membro] (member).
      Para outro membro que edita: Dividida (split), Só de [quem lançou] (author), Só minha
      (member com a própria participação) e Só de [outro membro] (member).
    violation: nenhuma
    source: FR6.1; Q2 (decorrência)
  - id: BR1.6
    statement: Num organizador com um só membro ativo, a opção Só de [nome] não aparece; os gastos já gravados não mudam.
    category: policy
    applies_to: OwnershipChoice
    trigger: abrir o registro rápido ou a edição com um só membro ativo
    logic: a tela mostra Dividida e Só minha; gastos member já gravados continuam como estão (o que esperava pela pessoa que saiu já virou recusado por BR6.1)
    violation: nenhuma
    source: FR6.1; premissa de requirements.md (organizador com um só membro)
  - id: BR1.5
    statement: Dividida desconta de cada membro a cota dele pela Divisão do mês; Só de quem lançou desconta 100% dela, sem confirmação.
    category: calculation
    applies_to: ShareInput.rule
    trigger: ler a parte de cada pessoa
    logic: split usa a cota da Divisão do mês; author é 100% da participação de quem lançou e nunca pede confirmação
    violation: nenhuma
    source: FR6.2; FR6.3; AC2.1.2; AC2.1.3

  # BR2 — Responder a confirmação (Ledger)
  - id: BR2.1
    statement: Um gasto passa a esperar a confirmação quando é gravado como Só de [nome] por alguém que não é a pessoa nomeada.
    category: state_transition
    applies_to: Transaction.confirmationStatus
    trigger: registrar um gasto Só de [nome], ou mudar um gasto de Dividida, Só de quem lançou ou Só de outra pessoa para Só de [nome]
    logic: SE ownership passa a member OU ownerMembershipId muda ENTÃO confirmationStatus = pending e confirmationAnsweredAt vazio, salvo pela regra BR3.3
    violation: nenhuma
    source: FR6.4; FR6.8; AC2.1.6; contrato 12
  - id: BR2.2
    statement: Enquanto espera ou depois de recusado, o gasto Só de [nome] não desconta de ninguém e fica fora dos totais.
    category: calculation
    applies_to: ShareInput.rule; MonthTotalsV2
    trigger: ler a parte de cada pessoa ou os totais do mês
    logic: member com pending ou refused tem rule zero e fica fora de expenseCents, dos totais por categoria e da Divisão
    violation: nenhuma
    source: FR6.4; FR6.5; AC2.2.1; AC2.2.5
  - id: BR2.3
    statement: Só a pessoa da participação nomeada, ativa, confirma ou recusa, e só um gasto que espera.
    category: authorization
    applies_to: app.answer_expense_confirmation
    trigger: confirmar ou recusar
    logic: >
      SE quem chama não é a pessoa ativa de ownerMembershipId ENTÃO recusa com 42501 (NOT_FOUND na
      tela, sem revelar o gasto); SE a resposta não é confirmed nem refused ENTÃO 22023; SE o gasto
      não é member pending ENTÃO 40001 (CONFLICT, "Este gasto já foi respondido ou mudou")
    violation: 'NOT_FOUND para quem lançou, outro membro ou não membro; CONFLICT para gasto que não espera mais'
    source: FR6.5; AC2.2.3; ADR-014; contrato 12
  - id: BR2.4
    statement: Confirmar faz o gasto descontar 100% da pessoa nomeada; recusar faz o gasto ficar recusado, sem descontar de ninguém.
    category: state_transition
    applies_to: Transaction.confirmationStatus
    trigger: resposta aceita por BR2.3
    logic: confirmationStatus = confirmed ou refused e confirmationAnsweredAt = agora; nenhum outro campo muda
    violation: nenhuma
    source: FR6.5; AC2.2.2; AC2.2.5
  - id: BR2.5
    statement: Não há prazo; um gasto espera até ser respondido, editado, apagado ou até a pessoa nomeada sair.
    category: policy
    applies_to: Transaction.confirmationStatus
    trigger: passar do tempo
    logic: nenhuma mudança automática pelo tempo
    violation: nenhuma
    source: FR6.6; AC2.2.4
  - id: BR2.6
    statement: Ninguém muda a situação da confirmação por um UPDATE direto.
    category: authorization
    applies_to: Transaction.confirmationStatus; Transaction.confirmationAnsweredAt
    trigger: UPDATE em app.transaction, app.recurring_series ou app.installment_purchase
    logic: o papel authenticated não tem privilégio de UPDATE nas duas colunas; só o banco as escreve, pela função de resposta, pela gravação (BR2.1, BR3.1 a BR3.3) e pela saída (BR6.1)
    violation: erro de privilégio (42501)
    source: ADR-014; AC2.2.3; US7.1

  # BR3 — Reconfirmação (Ledger)
  - id: BR3.1
    statement: Um Só de [nome] confirmado volta a esperar quando outra pessoa muda o valor, a data ou de quem é.
    category: state_transition
    applies_to: Transaction.confirmationStatus
    trigger: editar um gasto member confirmed
    logic: SE amountCents, occurredOn, ownership ou ownerMembershipId mudam E quem grava não é a pessoa nomeada ENTÃO confirmationStatus = pending e confirmationAnsweredAt vazio
    violation: nenhuma
    source: FR6.7; AC2.3.1; AC2.3.2
  - id: BR3.2
    statement: Mudar só a descrição ou a categoria não pede confirmação de novo.
    category: policy
    applies_to: Transaction.confirmationStatus
    trigger: editar um gasto member
    logic: description e categoryId não mexem na situação
    violation: nenhuma
    source: FR6.7; AC2.3.3
  - id: BR3.3
    statement: A própria pessoa nomeada não precisa confirmar o que ela mesma gravou, em dois casos só.
    category: state_transition
    applies_to: Transaction.confirmationStatus
    trigger: gravação feita pela pessoa ativa de ownerMembershipId (o ator é a participação ativa de auth.uid() no organizador)
    logic: >
      (a) SE o gasto já era member confirmed com a mesma ownerMembershipId E ela muda valor ou
      data ENTÃO continua confirmed (confirmationAnsweredAt não muda). (b) SE a gravação passa
      ownership a member, ou troca ownerMembershipId, nomeando a própria participação de quem
      grava ENTÃO nasce confirmed, com confirmationAnsweredAt = agora. Em qualquer outro caso a
      gravação da pessoa nomeada segue BR2.1, BR3.1 e BR3.2: um gasto pending ou refused dela
      continua pending ou refused quando ela muda valor, data, descrição ou categoria, e só a
      função de resposta (BR2.3) o confirma ou recusa
    violation: nenhuma
    source: Q2
  - id: BR3.5
    statement: Um gasto cuja participação nomeada já encerrou nunca volta a esperar; vira recusado.
    category: state_transition
    applies_to: Transaction.confirmationStatus
    trigger: outra pessoa muda valor ou data de um gasto member confirmed cuja participação nomeada está encerrada
    logic: SE BR3.1 levaria a pending E ownerMembershipId não está ativa ENTÃO confirmationStatus = refused e confirmationAnsweredAt = agora; quem lançou decide como em BR4.1
    violation: nenhuma
    source: Q1 (decorrência); FR6.5; FR6.7
  - id: BR3.6
    statement: Um só caminho no banco decide a situação numa gravação comum; os caminhos restritos gravam a situação que trazem.
    category: data_integrity
    applies_to: app.transaction; app.recurring_series; app.installment_purchase
    trigger: INSERT ou UPDATE nas três tabelas
    logic: >
      Um gatilho BEFORE INSERT OR UPDATE nas três tabelas calcula confirmationStatus e
      confirmationAnsweredAt a partir da linha anterior, da nova e da participação ativa de
      auth.uid() (BR2.1, BR3.1 a BR3.3, BR3.5), e zera os dois quando ownership não é member. As
      funções restritas que já decidem a situação (resposta BR2.4, saída BR6.1, cópia de
      ensure_series_month e write_installments BR5.1, decisão de recusado BR4.1 quando passa pelo
      banco) ligam uma marca local da transação (set_config(..., true), como app.account_deleting),
      e com a marca ligada o gatilho mantém os valores que vieram na gravação. A marca nunca é
      guardada, devolvida nem registrada
    violation: nenhuma
    source: ADR-014; BR2.6
  - id: BR3.4
    statement: Na edição de um Só de [nome] confirmado, a tela avisa antes de salvar que a pessoa vai precisar confirmar de novo.
    category: policy
    applies_to: OwnershipChoice (estado reconfirm)
    trigger: mudar valor, data ou de quem é num gasto confirmado, sendo outra pessoa
    logic: 'mostra "[nome] vai precisar confirmar este gasto de novo." no formulário, ligado ao grupo por aria-describedby'
    violation: nenhuma
    source: FR6.7; R9

  # BR4 — Gasto recusado (Ledger)
  - id: BR4.1
    statement: Recusado, quem lançou decide entre Fica só minha, Dividir ou Apagar.
    category: state_transition
    applies_to: Transaction.ownership
    trigger: quem lançou abre um gasto refused
    logic: >
      Fica só minha grava ownership author; Dividir grava ownership split; Apagar segue a exclusão
      que já existe para aquele tipo de lançamento. Os dois primeiros limpam ownerMembershipId e a
      confirmação e tiram o gasto dos recusados
    violation: nenhuma
    source: FR6.5; AC2.2.6; AC2.2.7; Q3
  - id: BR4.2
    statement: Um gasto recusado continua editável por qualquer membro ativo, como os outros; escolher de novo Só de [nome] pede nova confirmação.
    category: policy
    applies_to: Transaction
    trigger: editar um gasto refused
    logic: a edição de hoje vale; ownership member volta a pending pela BR2.1 (ou confirmed pela BR3.3)
    violation: nenhuma
    source: FR6.8; regras de edição de hoje
  - id: BR4.3
    statement: O gasto recusado de quem lançou e já saiu do organizador fica fora do saldo de todos até um membro ativo editá-lo ou apagá-lo.
    category: policy
    applies_to: Transaction
    trigger: quem lançou sai com um gasto recusado
    logic: nada muda sozinho; as ações de BR4.1 só aparecem para quem lançou, e os outros membros usam a edição e a exclusão de sempre
    violation: nenhuma
    source: Q1 (decorrência); FR6.5
  - id: BR4.4
    statement: Apagar continua permitido a qualquer membro ativo, em qualquer situação da confirmação, inclusive à pessoa nomeada.
    category: policy
    applies_to: Transaction
    trigger: apagar um gasto member pending, confirmed ou refused
    logic: a exclusão de hoje vale sem mudança; apagar tira o pedido junto com o gasto; não há aviso a quem lançou (a mudança não tem notificações)
    violation: nenhuma
    source: regras de exclusão de hoje; ADR-014 (apagar o gasto apaga o pedido)

  # BR5 — Séries e compras parceladas (Ledger)
  - id: BR5.1
    statement: A série e a compra guardam a escolha, e o banco a copia para cada ocorrência e parcela que escreve.
    category: data_integrity
    applies_to: app.ensure_series_month; app.write_installments
    trigger: escrever ocorrências ou parcelas
    logic: copia ownership, ownerMembershipId, confirmationStatus e confirmationAnsweredAt da série ou da compra
    violation: nenhuma
    source: ADR-014; contrato 12
  - id: BR5.2
    statement: Uma resposta vale para o grupo inteiro que espera a mesma pessoa.
    category: state_transition
    applies_to: app.answer_expense_confirmation
    trigger: responder uma ocorrência ou uma parcela
    logic: >
      aplica a resposta ao gasto respondido, à série ou compra dele e a toda ocorrência ou parcela
      dela que está pending para a mesma participação; uma ocorrência mudada sozinha ("só este
      mês") que espera outra pessoa, ou que não espera, não muda
    violation: nenhuma
    source: premissa de requirements.md; AC2.3.4; contrato 12
  - id: BR5.3
    statement: A escolha de uma ocorrência muda como as outras edições dela, "só este mês" ou "este e os próximos"; a de uma parcela muda a compra inteira.
    category: policy
    applies_to: Transaction.ownership
    trigger: mudar de quem é uma ocorrência ou uma parcela
    logic: '"só este mês" muda só a ocorrência; "este e os próximos" muda a série e as ocorrências desse mês em diante; a parcela segue a edição da compra inteira, como hoje. A reconfirmação de BR3.1 vale para o que foi mudado'
    violation: nenhuma
    source: premissa de requirements.md; regras de séries e parcelas de hoje
  - id: BR5.4
    statement: Fica só minha e Dividir, num gasto recusado de uma série ou compra, valem para o grupo recusado da mesma pessoa.
    category: state_transition
    applies_to: Transaction.ownership
    trigger: quem lançou decide um recusado de série ou compra
    logic: o mesmo grupo de BR5.2, com refused no lugar de pending
    violation: nenhuma
    source: FR6.5; premissa de requirements.md

  # BR6 — Saída do organizador (Ledger, Q1)
  - id: BR6.1
    statement: Quando a pessoa nomeada sai, é removida ou exclui a conta, todo gasto que espera a resposta dela passa a recusado.
    category: state_transition
    applies_to: Transaction.confirmationStatus
    trigger: MembershipEnded da participação nomeada
    logic: >
      na mesma transação da saída, os gastos, séries e compras member pending com essa
      participação passam a refused, com confirmationAnsweredAt = agora. A função restrita aceita
      só uma participação encerrada nessa mesma transação (ended_at = now(), como
      app.freeze_split_on_exit); chamada de novo depois, para uma participação já tratada, devolve
      0 sem mudar nada; para uma participação ativa, ou encerrada antes com gastos ainda pending,
      recusa com 42501. Devolve quantas linhas mudou. O Ledger assina MembershipEnded depois do
      IncomeSplit, e o teste de ordem (subscribersOf("MembershipEnded")) cresce junto
    violation: uma falha desfaz a saída inteira
    source: Q1; observação de US2.2
  - id: BR6.2
    statement: O gasto que a pessoa que saiu já tinha confirmado continua dela.
    category: policy
    applies_to: Transaction
    trigger: MembershipEnded
    logic: member confirmed não muda
    violation: nenhuma
    source: Q1
  - id: BR6.3
    statement: O gasto recusado porque a pessoa saiu mostra a marca da saída.
    category: policy
    applies_to: TransactionRow
    trigger: listar um gasto refused cuja participação nomeada está encerrada
    logic: 'marca "recusado: ex-membro saiu do organizador" no lugar de "recusado por [nome]"'
    violation: nenhuma
    source: Q1

  # BR7 — Totais, Divisão e parte de cada um (Ledger, IncomeSplit)
  - id: BR7.1
    statement: A Divisão soma só os gastos Divididos do mês.
    category: calculation
    applies_to: private.split_expense_total; app.month_split; app.freeze_split_on_exit
    trigger: calcular a Divisão de um mês
    logic: soma amountCents dos gastos com ownership split no mês; author e member ficam fora
    violation: nenhuma
    source: FR6.2; ADR-014; contrato 11
  - id: BR7.2
    statement: Os totais do organizador deixam de fora os gastos que esperam ou foram recusados.
    category: calculation
    applies_to: getMonthTotals; getMonthExpensesByCategory; getMonthlyTotals; getMonthTotalsByOrganizer
    trigger: ler os totais do mês
    logic: soma todo gasto, salvo member pending e member refused
    violation: nenhuma
    source: FR6.4; FR4.3; contrato 2 (MonthTotalsV2)
  - id: BR7.3
    statement: A lista do mês mostra todos os gastos, com a marca de cada um.
    category: policy
    applies_to: listMonthExpenses; TransactionRow
    trigger: listar os gastos do organizador
    logic: 'marcas em texto: "aguardando sua confirmação" para a pessoa nomeada, "aguardando confirmação de [nome]" para os outros, "recusado por [nome]" (ou a de BR6.3), e "Só de [nome]" ou "Só de [quem lançou]" nos confirmados e nos de author'
    violation: nenhuma
    source: FR6.4; unit-of-work.md (U3); interaction-spec.md (TransactionRow)
  - id: BR7.4
    statement: A parte de uma pessoa em cada gasto é full, split ou zero.
    category: calculation
    applies_to: ShareInput.rule
    trigger: getMyShareInputs
    logic: >
      full: organizador pessoal, ou author com quem lançou sendo a pessoa, ou member confirmed com
      a participação da pessoa; split: ownership split; zero: member pending ou refused, author de
      outra pessoa, member de outra pessoa
    violation: nenhuma
    source: contrato 2; FR6.2 a FR6.5
  - id: BR7.5
    statement: As listas de pendências trazem só o que é da pessoa.
    category: authorization
    applies_to: listMyPendingConfirmations; listMyRefusedExpenses
    trigger: ler pendências
    logic: pendentes são member pending com a participação ativa da pessoa; recusados são member refused que a pessoa lançou, em organizadores em que ela é ativa
    violation: nenhuma
    source: contrato 2; FR6.6
  - id: BR7.6
    statement: Num mês com a Divisão congelada, mudar de quem é um gasto é permitido e não recalcula a Divisão congelada.
    category: policy
    applies_to: app.split_snapshot
    trigger: mudar ownership, ou responder, num gasto de mês congelado
    logic: o snapshot (total e cotas) fica como foi congelado, como já acontece hoje com qualquer edição de gasto num mês congelado; a mudança afeta só os totais do organizador (BR7.2) e a parte de cada um que U4 calcula; a tela não mostra aviso
    violation: nenhuma
    source: FR5.6 (mês congelado não muda); regras de congelamento de hoje

  # BR8 — Privacidade, migração e registros
  - id: BR8.1
    statement: Os campos novos ficam sob as políticas de RLS que já isolam os gastos por membro ativo do organizador.
    category: authorization
    applies_to: app.transaction; app.recurring_series; app.installment_purchase
    trigger: qualquer leitura ou escrita
    logic: um não membro não lê nem muda; outro membro não muda a situação da confirmação (BR2.6)
    violation: nenhuma linha ou 42501
    source: US7.1; ADR-014
  - id: BR8.2
    statement: A migração converte o que existe sem perder nada.
    category: data_integrity
    applies_to: migração de U3
    trigger: aplicar a migração
    logic: split_mode split vira ownership split; individual vira author; vazio continua vazio (Pessoal); split_mode fica até uma entrega posterior
    violation: a migração falha e nada muda
    source: ADR-014; contrato 12; team.md (Deployment)
  - id: BR8.4
    statement: Enquanto split_mode existir, o banco mantém split_mode e ownership iguais, para o código anterior continuar funcionando depois de uma volta atrás.
    category: data_integrity
    applies_to: app.transaction; app.recurring_series; app.installment_purchase
    trigger: INSERT ou UPDATE nas três tabelas
    logic: >
      Uma gravação que muda só split_mode (código anterior) define ownership (split vira split,
      individual vira author, limpando ownerMembershipId e a confirmação). Uma gravação que define
      ownership (código de U3) define split_mode (split vira split; author e member viram
      individual, que o código anterior já deixa fora da Divisão). O código de U3 nunca lê
      split_mode. A ponte sai junto com a coluna, numa migração posterior
    violation: nenhuma
    source: team.md (Deployment, toda migração funciona com o código da publicação anterior); revisão R-04
  - id: BR8.3
    statement: Os registros das ações levam só código e resultado, sem valores, nomes ou descrições.
    category: policy
    applies_to: logger
    trigger: mudar de quem é, confirmar, recusar ou decidir um recusado
    logic: 'códigos transaction.ownership (troca o transaction.split_mode de hoje), transaction.confirm, transaction.refuse; a decisão de um recusado usa transaction.ownership e a exclusão usa os códigos de exclusão de hoje'
    violation: nenhuma
    source: AC7.1.4; NFR7 (padrão de U1 e U2)

  # BR9 — Telas antes de U4 (Q3)
  - id: BR9.1
    statement: O registro rápido e a edição usam o OwnershipChoice no lugar da escolha Dividida/Individual.
    category: policy
    applies_to: QuickAdd; EditScreen
    trigger: abrir o registro rápido ou a edição num organizador compartilhado
    logic: 'grupo "De quem é" com as opções de BR1.4; com Só de [nome] marcada, a frase "[nome] precisa confirmar este gasto. Até lá ele não desconta de ninguém."; com três ou mais membros, "Só de..." abre a lista dos outros membros ativos'
    violation: nenhuma
    source: R9; interaction-spec.md (OwnershipChoice)
  - id: BR9.2
    statement: A pessoa nomeada confirma ou recusa no topo da tela do gasto; quem lançou decide um recusado no mesmo lugar.
    category: policy
    applies_to: EditScreen
    trigger: abrir um gasto pending (sendo a pessoa nomeada) ou refused (sendo quem lançou)
    logic: '[Confirmar] e [Recusar] para a pessoa nomeada; [Fica só minha], [Dividir] e [Apagar] para quem lançou; Recusar e Apagar pedem confirmação; o resultado sai em Toast e numa região aria-live ("Gasto confirmado.", "Gasto recusado.")'
    violation: nenhuma
    source: Q3; interaction-spec.md (padrões gerais)
```

## Mudanças de contrato que U3 faz no mesmo trabalho

- **Contrato 12:**
  - `app.answer_expense_confirmation` aplica a resposta ao grupo que espera a mesma participação (BR5.2), em vez de "à série ou compra e a toda ocorrência ou parcela";
  - a regra da gravação ganha a exceção de BR3.3 (quem grava é a própria pessoa nomeada);
  - entra a função restrita da saída (BR6.1), chamada pela reação do Ledger a `MembershipEnded`, que aceita só uma participação encerrada na mesma transação, como `app.freeze_split_on_exit`.
- **Contrato 10 (eventos):** o Ledger passa a assinar `MembershipEnded`. O `x-subscribers` do catálogo e o teste do catálogo mudam juntos.
- **Contrato 2:** nada muda na forma. `OwnershipV2`, `listMyPendingConfirmations`, `listMyRefusedExpenses` e `getMyShareInputs` entram como já estão escritos.

## Resumo

- **BR1:** as três escolhas, onde valem e como a tela as mostra para quem lançou e para outro membro.
- **BR2 e BR3:** quando o gasto espera, quem responde, o que a resposta faz e quando volta a esperar.
- **BR4:** o que quem lançou faz com um recusado.
- **BR5:** séries e compras, com a resposta valendo para o grupo que espera a mesma pessoa.
- **BR6:** a saída da pessoa nomeada recusa o que esperava por ela (Q1).
- **BR7:** a Divisão soma só Dividida, e os totais deixam de fora o que espera ou foi recusado.
- **BR8 e BR9:** privacidade, migração, registros e as telas até U4 (Q3).
