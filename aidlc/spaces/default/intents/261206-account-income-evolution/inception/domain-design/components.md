# Componentes — Dinheiro no nível da pessoa

**Entradas:**
- Requisitos: `inception/requirements-analysis/requirements.md` (requirements, FR1 a FR17 e NFR1 a NFR10).
- Histórias: `inception/user-stories/stories.md` (stories, US1.1 a US7.2).
- Telas: `inception/refined-mockups/mockups.md` e `interaction-spec.md` (R1 a R14 e os componentes de interface novos).
- Base de conhecimento do código: `codekb/money-circle/architecture.md` (architecture: monólito modular, portas versionadas, eventos na mesma transação, RLS em três chaves, ADR-005) e `codekb/money-circle/component-inventory.md` (component-inventory: Account, Organizers, Categories, Ledger, IncomeSplit, MonthlyOverview, Web App, UiKit).
- Decisões da primeira entrega: ADR-001 a ADR-010 (intenção 261127-finance-organizer).
- Práticas: `inception/practices-discovery/team-practices.md` (team-practices: esqueleto `domain/`, `application/`, `infrastructure/`, `contracts/`; código em inglês).
- Respostas: Q1 a Q4 de `domain-design-questions.md`, confirmadas no resumo.

## Como ler este documento

Um componente é um bloco de software que escrevemos, com regras e dados próprios. O banco, o Auth e as bibliotecas são dependências externas. Cada componente de domínio segue o mesmo estilo da primeira entrega (ADR-001): domínio em TypeScript puro, casos de uso com dependências injetadas, repositórios sobre a transação da pessoa e portas versionadas `*PortV1`.

Uma chamada `sync` é uma porta de outro componente chamada na mesma transação. Um `event` é um fato publicado por um componente, ao qual outro reage na mesma transação (ADR-009). Num `event`, quem reage lista quem publica no próprio `depends_on`, com `style: event`; quando quem reage também chama o publicador por porta, fica uma linha só, `sync`, e a interação cita o evento (por exemplo, Cards → Organizers). Uma leitura que só acontece dentro de uma função restrita do banco não é `depends_on`: ela aparece em `external_dependencies` de quem chama a função (por exemplo, IncomeSplit lendo as fontes do PersonalIncome). Um componente nunca escreve as tabelas de outro. As únicas leituras entre tabelas de donos diferentes são as funções restritas do banco que já existiam (`app.month_split`, `app.freeze_split_on_exit`) e as que esta frente acrescenta, cada uma registrada num ADR.

**O que esta frente muda:**
- **Novos:** PersonalIncome, PersonalBalance, Savings, Benefits e Cards.
- **Mudam:** Account (perde os cartões), Categories (sem categorias de entrada), Ledger (só gastos, "de quem é", confirmação, pago com benefício), IncomeSplit (sem renda por vínculo), MonthlyOverview (topo sem entradas), UiKit e WebApp.
- **Sem mudança de fronteira:** SharedKernel e Organizers.

## Catálogo

```yaml
components:
  - name: SharedKernel
    summary: Objetos de valor comuns, como dinheiro em centavos inteiros e o mês no fuso de São Paulo.
    behaviour: >
      Money em centavos inteiros (nunca ponto flutuante), com divisão exata e proporcional que
      distribui o resto centavo a centavo; MonthRef e CivilDate no fuso America/Sao_Paulo;
      Result e os erros tipados; formatação BRL. Esta frente acrescenta o teto de valor
      R$ 9.999.999,99 para fontes de rendimento (FR1.1) e as operações de soma de saldo que
      nunca saem de inteiros (NFR3). Sem dependências.
    responsibilities:
      - Money em centavos inteiros e as suas operações
      - MonthRef e CivilDate no fuso de São Paulo
      - Result e erros tipados
    depends_on: []
    dependents:
      - component: Account
        interaction: Money, MonthRef e Result
      - component: Organizers
        interaction: Result e identificadores
      - component: Categories
        interaction: Result
      - component: Ledger
        interaction: Money, MonthRef, divisão de parcelas
      - component: IncomeSplit
        interaction: divisão proporcional exata
      - component: MonthlyOverview
        interaction: somas em centavos
      - component: PersonalIncome
        interaction: Money, MonthRef e o teto de valor
      - component: PersonalBalance
        interaction: somas do saldo em centavos e meses
      - component: Savings
        interaction: Money
      - component: Benefits
        interaction: Money
      - component: Cards
        interaction: Money e mês da fatura
      - component: UiKit
        interaction: formatação BRL e leitura do valor digitado
      - component: WebApp
        interaction: Result para mensagens
    external_dependencies: []
    entities: []

  - name: Account
    summary: A conta da pessoa, com perfil, aceites dos textos legais, sessão e exclusão de conta.
    behaviour: >
      Mantém o perfil e o aceite versionado da política e dos termos; a versão nova desta frente
      cobre rendimentos, patrimônio, investimentos, VR/VA e cartão compartilhado, e toda conta
      aceita antes de continuar (FR16). Guarda quando a pessoa escolheu "Fazer depois" nas
      boas-vindas (FR3.2). Os cartões saem daqui e vão para Cards (ADR-013). A exclusão de conta
      continua tudo ou nada numa transação e publica AccountDeleted, ao qual reagem Organizers e
      os componentes novos para apagar os dados da pessoa e encerrar compartilhamentos (FR17.3).
      A ordem dos assinantes de AccountDeleted é fixa e testada: primeiro Organizers, cujos
      MembershipEnded congelam a Divisão (que ainda lê as fontes da pessoa); só depois Cards,
      PersonalIncome, PersonalBalance, Savings e Benefits apagam os dados (ADR-018).
    responsibilities:
      - Perfil, tema e a marca de boas-vindas adiadas
      - Aceite versionado dos textos legais (FR16)
      - Exclusão de conta tudo ou nada e o evento AccountDeleted (FR17.3)
    depends_on:
      - component: SharedKernel
        interaction: Money, MonthRef e Result
        style: sync
    dependents:
      - component: Organizers
        interaction: reage a AccountDeleted e AccountActivated
      - component: PersonalIncome
        interaction: reage a AccountDeleted apagando fontes, ajustes e entradas avulsas
      - component: PersonalBalance
        interaction: reage a AccountDeleted apagando o patrimônio informado
      - component: Savings
        interaction: reage a AccountDeleted apagando as caixinhas
      - component: Benefits
        interaction: reage a AccountDeleted apagando benefícios e recargas
      - component: Cards
        interaction: reage a AccountDeleted apagando os cartões da pessoa e encerrando os compartilhamentos dela
      - component: WebApp
        interaction: aceite, boas-vindas, perfil e exclusão
    external_dependencies:
      - name: Supabase Auth
        kind: third-party-api
        purpose: identidade e sessões
      - name: PostgreSQL (Supabase, sa-east-1)
        kind: database
        purpose: perfil, aceites e registro de exclusões, isolados por pessoa
    entities:
      - name: UserProfile
        identifier: personId
        attributes: [personId, displayName, theme, welcomeDeferredAt, createdAt]
      - name: PolicyAcceptance
        identifier: acceptanceId
        attributes: [acceptanceId, personId, document, version, acceptedAt]
        references:
          - entity: UserProfile
            owned_by: Account
            relationship: cada aceite é de uma pessoa
      - name: AccountDeletionLog
        identifier: personId
        attributes: [personId, deletedAt]
      - name: RecoveryLinkUse
        identifier: linkHash
        attributes: [linkHash, usedAt]

  - name: Organizers
    summary: Organizadores, vínculos, convites e membros, como na primeira entrega.
    behaviour: >
      Sem mudança de fronteira. Continua dono dos organizadores, dos vínculos (dono ou membro,
      ativo ou encerrado) e dos convites, e publica OrganizerDeleted e MembershipEnded. Esta
      frente passa a consultá-lo para saber se duas pessoas dividem um organizador compartilhado
      ativo (FR11.1) e quais organizadores a pessoa tem, para o painel (FR8.3).
    responsibilities:
      - Organizadores, vínculos e convites
      - Responder se duas pessoas dividem um organizador compartilhado ativo
      - Eventos OrganizerDeleted e MembershipEnded
    depends_on:
      - component: SharedKernel
        interaction: Result e identificadores
        style: sync
      - component: Account
        interaction: cria o Pessoal em AccountActivated e trata os vínculos em AccountDeleted
        style: event
      - component: Ledger
        interaction: conta os lançamentos de um organizador antes de excluí-lo (herdado da primeira entrega)
        style: sync
    dependents:
      - component: Categories
        interaction: confere o vínculo e reage a OrganizerCreated e OrganizerDeleted
      - component: Ledger
        interaction: confere o vínculo, identifica a participação e reage a OrganizerDeleted
      - component: IncomeSplit
        interaction: membros ativos e reação a MembershipEnded e OrganizerDeleted
      - component: MonthlyOverview
        interaction: confere o vínculo
      - component: PersonalBalance
        interaction: lista os organizadores da pessoa e os vínculos dela
      - component: Cards
        interaction: quem divide um organizador ativo com o dono e reação a MembershipEnded
      - component: WebApp
        interaction: telas de organizadores, membros e convites
    external_dependencies:
      - name: PostgreSQL (Supabase, sa-east-1)
        kind: database
        purpose: organizadores, vínculos e convites, com RLS por organizador
    entities:
      - name: Organizer
        identifier: organizerId
        attributes: [organizerId, name, kind, createdAt]
      - name: Membership
        identifier: membershipId
        attributes: [membershipId, organizerId, personId, role, status, displayName, endedAt, endReason]
        references:
          - entity: Organizer
            owned_by: Organizers
            relationship: cada vínculo é de um organizador
          - entity: UserProfile
            owned_by: Account
            relationship: cada vínculo ativo é de uma pessoa; o encerrado perde a pessoa
      - name: Invitation
        identifier: invitationId
        attributes: [invitationId, organizerId, emailHash, codeHash, expiresAt, status]
        references:
          - entity: Organizer
            owned_by: Organizers
            relationship: cada convite é para um organizador

  - name: Categories
    summary: Categorias de gasto de cada organizador.
    behaviour: >
      Igual à primeira entrega, mas só com categorias de gasto: as categorias de entrada deixam
      de ser criadas e oferecidas, e a migração as retira (FR4.2). Nomes únicos sem diferenciar
      maiúsculas e acentos, "Outras" fixa, arquivar e restaurar, ordem pelas mais usadas.
    responsibilities:
      - Categorias de gasto por organizador
      - Ordem do registro rápido pelas mais usadas
    depends_on:
      - component: SharedKernel
        interaction: Result
        style: sync
      - component: Organizers
        interaction: confere o vínculo e reage à criação e exclusão de organizadores
        style: sync
      - component: Ledger
        interaction: contagem de uso por categoria (herdado da primeira entrega)
        style: sync
    dependents:
      - component: Ledger
        interaction: confere se a categoria é de gasto, ativa e do organizador
      - component: MonthlyOverview
        interaction: nomes e ícones das categorias
      - component: PersonalBalance
        interaction: nomes das categorias em "Gastos por categoria" e na lista do mês
      - component: WebApp
        interaction: tela de categorias
    external_dependencies:
      - name: PostgreSQL (Supabase, sa-east-1)
        kind: database
        purpose: categorias, com RLS por organizador
    entities:
      - name: Category
        identifier: categoryId
        attributes: [categoryId, organizerId, name, icon, archivedAt, isDefault]
        references:
          - entity: Organizer
            owned_by: Organizers
            relationship: cada categoria pertence a um organizador

  - name: Ledger
    summary: Os gastos dos organizadores, com recorrentes, parcelas, "de quem é", confirmação e forma de pagamento.
    behaviour: >
      Passa a registrar só gastos (FR4.1); os lançamentos de entrada são retirados pela migração
      (FR4.2). Cada gasto de organizador compartilhado tem um "de quem é" com três valores:
      dividida (padrão), de quem lançou ou de outro membro ativo nomeado (FR6.1, ADR-014). Um
      gasto de outro membro nasce "aguardando confirmação" e só a pessoa nomeada confirma ou
      recusa (FR6.4, FR6.5); recusado, quem lançou escolhe Só minha, Dividida ou apagar. Mudar
      valor, data ou dono de um gasto confirmado, ou mudar qualquer gasto para outro membro,
      volta a pedir confirmação (FR6.7, FR6.8); numa compra parcelada ou série, a escolha e a
      confirmação valem para todas as parcelas ou ocorrências. Um gasto pode ser pago com um
      benefício da própria pessoa: então ele é sempre "de quem lançou", não entra em fatura nem
      na Divisão (FR15.2, Q4 dos esboços refinados). Uma compra no cartão guarda o cartão e o mês
      da fatura, calculado pelo dia de fechamento que Cards informa; só o dono e a pessoa
      convidada aceita podem usar um cartão (FR11.4). Informa as partes de cada pessoa por
      organizador e mês (sem a Divisão), as pendências de confirmação e os gastos por benefício.
    responsibilities:
      - Registrar, editar, desfazer e excluir gastos sem duplicar
      - 'O "de quem é" e a confirmação de "Só de [nome]" (FR6)'
      - Recorrentes e parcelas, com a confirmação valendo para todas
      - Compra no cartão com o mês da fatura (FR7.3, FR13.1)
      - Gasto pago com benefício (FR15.2)
      - Leituras de gastos por mês, organizador, categoria, pessoa, cartão e benefício
    depends_on:
      - component: SharedKernel
        interaction: Money, MonthRef e divisão de parcelas
        style: sync
      - component: Organizers
        interaction: confere o vínculo, o membro nomeado e reage a OrganizerDeleted
        style: sync
      - component: Categories
        interaction: confere a categoria de gasto
        style: sync
      - component: Cards
        interaction: dia de fechamento e permissão de usar o cartão ao registrar uma compra
        style: sync
    dependents:
      - component: Organizers
        interaction: contagem de lançamentos do organizador
      - component: Categories
        interaction: uso por categoria
      - component: IncomeSplit
        interaction: total de gastos divididos do mês e ensureMonth
      - component: MonthlyOverview
        interaction: totais do organizador e lista do mês
      - component: PersonalBalance
        interaction: gastos de cada organizador da pessoa no mês, com "de quem é" e confirmação
      - component: Benefits
        interaction: gastos pagos com cada benefício, por mês, organizador e categoria
      - component: WebApp
        interaction: registro rápido, edição, lista e pendências de confirmação
    external_dependencies:
      - name: PostgreSQL (Supabase, sa-east-1)
        kind: database
        purpose: gastos, séries e compras, com RLS por organizador; um gatilho no banco confere o dono do benefício (ADR-015)
    entities:
      - name: Transaction
        identifier: transactionId
        attributes: [transactionId, organizerId, amount, categoryId, occurredOn, description, authorMembershipId, ownership, ownerMembershipId, confirmationStatus, confirmationAnsweredAt, paidWithBenefitId, cardId, invoiceMonth, idempotencyKey, recurringSeriesId, installmentPurchaseId, installmentNumber, createdAt]
        references:
          - entity: Organizer
            owned_by: Organizers
            relationship: cada gasto pertence a um organizador
          - entity: Membership
            owned_by: Organizers
            relationship: cada gasto foi lançado por uma participação e pode ser de outra participação nomeada
          - entity: Category
            owned_by: Categories
            relationship: cada gasto tem uma categoria de gasto
          - entity: Card
            owned_by: Cards
            relationship: uma compra no cartão aponta para o cartão usado
          - entity: Benefit
            owned_by: Benefits
            relationship: um gasto pago com VR/VA aponta para o benefício de quem lançou
      - name: RecurringSeries
        identifier: seriesId
        attributes: [seriesId, organizerId, amount, categoryId, description, ownership, ownerMembershipId, confirmationStatus, paidWithBenefitId, dayOfMonth, startMonth, endMonth, authorMembershipId]
        references:
          - entity: Organizer
            owned_by: Organizers
            relationship: cada série pertence a um organizador
          - entity: Membership
            owned_by: Organizers
            relationship: cada série foi criada por uma participação
          - entity: Category
            owned_by: Categories
            relationship: cada série usa uma categoria
      - name: InstallmentPurchase
        identifier: purchaseId
        attributes: [purchaseId, organizerId, totalAmount, installmentCount, cardId, purchasedOn, firstInvoiceMonth, categoryId, description, ownership, ownerMembershipId, confirmationStatus, authorMembershipId]
        references:
          - entity: Card
            owned_by: Cards
            relationship: cada compra parcelada foi feita num cartão
          - entity: Organizer
            owned_by: Organizers
            relationship: cada compra parcelada pertence a um organizador
          - entity: Membership
            owned_by: Organizers
            relationship: cada compra parcelada foi registrada por uma participação
          - entity: Category
            owned_by: Categories
            relationship: cada compra parcelada usa uma categoria

  - name: Cards
    summary: Cartões da pessoa, compartilhamento com quem divide um organizador, fatura, pagamento e repasse.
    behaviour: >
      Recebe os cartões do Account (nome de 1 a 40 caracteres, fechamento de 1 a 31, arquivar e
      restaurar, nunca apagar) (FR10.2, ADR-013). O dono convida só quem divide com ele um
      organizador compartilhado ativo; a pessoa convidada aceita ou recusa; o dono para de
      compartilhar ou a convidada sai; o compartilhamento termina sozinho quando os dois deixam
      de dividir qualquer organizador ativo (FR11.1 a FR11.3, premissa de requirements). Informa
      ao Ledger o fechamento e se uma pessoa pode usar o cartão. Guarda os pagamentos e os
      repasses de cada fatura, lançados à mão, que nunca mudam o saldo (FR13.3, FR13.4). A
      fatura (compras do mês pelo fechamento, total, situação, parte da convidada, Pessoal do
      outro só somado) é montada por uma função restrita do banco, a única que lê as compras de
      um cartão através dos organizadores, sem devolver descrição, categoria nem data das
      compras do Pessoal do outro (FR12, FR13.1, FR13.2, ADR-013).
    responsibilities:
      - Cartões da pessoa (FR10)
      - Convite, aceite, saída e fim do compartilhamento (FR11)
      - Pagamentos e repasses ligados à fatura (FR13.3, FR13.4)
      - Fatura com a privacidade do Pessoal (FR12, FR13.1, FR13.2)
    depends_on:
      - component: SharedKernel
        interaction: Money e mês da fatura
        style: sync
      - component: Account
        interaction: apaga os cartões e encerra os compartilhamentos em AccountDeleted
        style: event
      - component: Organizers
        interaction: confere se dono e convidada dividem um organizador ativo e reage a MembershipEnded
        style: sync
    dependents:
      - component: Ledger
        interaction: dia de fechamento e permissão de usar o cartão
      - component: WebApp
        interaction: seção Cartões, compartilhar, fatura, pagamento, repasse e convites pendentes
    external_dependencies:
      - name: PostgreSQL (Supabase, sa-east-1)
        kind: database
        purpose: cartões, compartilhamentos, pagamentos e repasses, isolados por dono e pessoa convidada; função restrita da fatura
    entities:
      - name: Card
        identifier: cardId
        attributes: [cardId, ownerPersonId, name, closingDay, archivedAt, createdAt]
        references:
          - entity: UserProfile
            owned_by: Account
            relationship: cada cartão é de uma pessoa
      - name: CardShare
        identifier: shareId
        attributes: [shareId, cardId, guestPersonId, status, invitedAt, answeredAt, endedAt, endReason]
        references:
          - entity: Card
            owned_by: Cards
            relationship: cada compartilhamento é de um cartão
          - entity: UserProfile
            owned_by: Account
            relationship: cada compartilhamento tem uma pessoa convidada
      - name: InvoicePayment
        identifier: paymentId
        attributes: [paymentId, cardId, invoiceMonth, amount, paidOn, recordedByPersonId]
        references:
          - entity: Card
            owned_by: Cards
            relationship: cada pagamento é de uma fatura de um cartão
      - name: InvoiceTransfer
        identifier: transferId
        attributes: [transferId, cardId, invoiceMonth, amount, transferredOn, recordedByPersonId]
        references:
          - entity: Card
            owned_by: Cards
            relationship: cada repasse é de uma fatura de um cartão

  - name: PersonalIncome
    summary: As fontes de rendimento da pessoa, os ajustes de cada mês e as entradas avulsas.
    behaviour: >
      A pessoa mantém fontes com nome, valor padrão mensal (centavos, maior que zero, até
      R$ 9.999.999,99) e mês de início (FR1.1). O valor padrão vale todo mês desde o início
      (FR1.2); mudá-lo vale do mês atual em diante, guardando o histórico para os meses
      anteriores (FR1.4); encerrar vale a partir de um mês (FR1.5). Um mês pode ser ajustado,
      inclusive para zero, e desfazer volta ao padrão (FR1.3). Entradas avulsas têm data, valor
      e descrição e só somam no saldo (FR1.6). Informa, por mês, as entradas da pessoa
      (fontes com ajuste mais avulsas) e a renda que conta na Divisão (só as fontes). Tudo é
      lido e mudado só pela própria pessoa (FR17.1); a única leitura de outra pessoa é a das
      funções restritas da Divisão, no banco (ADR-016).
    responsibilities:
      - Fontes de rendimento, histórico do valor padrão e encerramento (FR1.1, FR1.2, FR1.4, FR1.5)
      - Ajustes do mês (FR1.3)
      - Entradas avulsas (FR1.6)
      - Entradas do mês e renda da Divisão de um mês
    depends_on:
      - component: SharedKernel
        interaction: Money, MonthRef e o teto de valor
        style: sync
      - component: Account
        interaction: apaga os dados em AccountDeleted
        style: event
    dependents:
      - component: PersonalBalance
        interaction: entradas do mês da própria pessoa (a porta devolve só a renda de quem chama)
      - component: WebApp
        interaction: Perfil > Rendimentos e patrimônio, entradas do mês e entrada avulsa
    external_dependencies:
      - name: PostgreSQL (Supabase, sa-east-1)
        kind: database
        purpose: fontes, valores, ajustes e entradas avulsas, isolados por dono; as fontes e os ajustes também são lidos pelas funções restritas da Divisão (app.month_split, app.freeze_split_on_exit), sem porta de código (ADR-016)
    entities:
      - name: IncomeSource
        identifier: sourceId
        attributes: [sourceId, personId, name, startMonth, endMonth, createdAt]
        references:
          - entity: UserProfile
            owned_by: Account
            relationship: cada fonte é de uma pessoa
      - name: IncomeSourceAmount
        identifier: amountId
        attributes: [amountId, sourceId, fromMonth, defaultAmount]
        references:
          - entity: IncomeSource
            owned_by: PersonalIncome
            relationship: cada valor padrão vale para uma fonte a partir de um mês
      - name: MonthAdjustment
        identifier: adjustmentId
        attributes: [adjustmentId, sourceId, month, amount]
        references:
          - entity: IncomeSource
            owned_by: PersonalIncome
            relationship: cada ajuste muda uma fonte num mês
      - name: OneOffIncome
        identifier: oneOffId
        attributes: [oneOffId, personId, receivedOn, amount, description]
        references:
          - entity: UserProfile
            owned_by: Account
            relationship: cada entrada avulsa é de uma pessoa

  - name: IncomeSplit
    summary: A Divisão proporcional à renda num organizador compartilhado, agora com a renda do perfil.
    behaviour: >
      Perde a renda por vínculo (`monthly_income` sai na migração, FR4.2) e mantém, por vínculo,
      o consentimento e a visibilidade (proporção ou valor), com o texto novo do consentimento
      (FR5.2). A renda de cada membro ativo num mês é a soma das fontes dele vigentes no mês, com
      ajuste, sem entradas avulsas (FR5.1); ela é lida só dentro do banco, por `app.month_split`,
      que continua o único leitor da renda de outros e só devolve o valor de quem escolheu mostrá-lo
      (FR5.4, ADR-016). Sem renda ou sem consentimento de algum membro, o mês fica esperando e diz
      quem falta (FR5.3). Ajustar a renda recalcula o mês, que é sempre calculado na leitura,
      exceto quando congelado (FR5.5). O congelamento continua em saída, remoção, exclusão de
      conta e retirada do consentimento, guardando as proporções e cotas do mês a partir da renda
      do perfil naquele momento (FR5.6). Passa a ter uma porta pública com as cotas da pessoa por
      organizador e mês e as Divisões em espera, sem valores de renda.
    responsibilities:
      - Consentimento e visibilidade por vínculo (FR5.2)
      - Divisão do mês pela renda do perfil (FR5.1, FR5.3, FR5.4, FR5.5)
      - Congelamento (FR5.6)
      - Cotas da pessoa e Divisões em espera, sem renda
    depends_on:
      - component: SharedKernel
        interaction: divisão proporcional exata
        style: sync
      - component: Organizers
        interaction: membros ativos e reação a MembershipEnded e OrganizerDeleted
        style: sync
      - component: Ledger
        interaction: total de gastos divididos do mês e ensureMonth
        style: sync
    dependents:
      - component: PersonalBalance
        interaction: cota da pessoa por organizador e mês e Divisões em espera
      - component: WebApp
        interaction: aba Divisão, consentimento e pendências de Divisão
    external_dependencies:
      - name: PostgreSQL (Supabase, sa-east-1)
        kind: database
        purpose: consentimentos e meses congelados; funções restritas app.month_split e app.freeze_split_on_exit, que leem no banco as tabelas de fontes e ajustes do PersonalIncome (nunca por porta de código, ADR-016)
    entities:
      - name: IncomeSharingSettings
        identifier: membershipId
        attributes: [membershipId, consentedAt, consentVersion, visibility]
        references:
          - entity: Membership
            owned_by: Organizers
            relationship: cada preferência é de um vínculo
      - name: SplitSnapshot
        identifier: snapshotId
        attributes: [snapshotId, organizerId, month, frozenAt, reason, splitTotal]
        references:
          - entity: Organizer
            owned_by: Organizers
            relationship: cada mês congelado é de um organizador
      - name: SplitSnapshotShare
        identifier: shareId
        attributes: [shareId, snapshotId, membershipId, proportion, shareAmount]
        references:
          - entity: SplitSnapshot
            owned_by: IncomeSplit
            relationship: cada cota congelada pertence a um mês congelado
          - entity: Membership
            owned_by: Organizers
            relationship: cada cota congelada é de um vínculo

  - name: MonthlyOverview
    summary: Leituras do organizador (resumo, meses e exportação), sem renda e sem saldo da pessoa.
    behaviour: >
      Continua só de leitura e nunca lê o IncomeSplit (ADR-005, ADR-012). O topo do organizador
      deixa de mostrar entradas menos gastos e passa a dar o total de saídas do mês, sem os
      gastos aguardando confirmação ou recusados (FR4.3, FR9); a "minha parte" do topo vem do
      PersonalBalance. A exportação CSV continua sem renda e não leva patrimônio, saldo,
      caixinhas nem benefícios (FR17.2).
    responsibilities:
      - Total de saídas do mês do organizador (FR9)
      - Resumo por categoria e janela de meses
      - Exportação CSV sem dados da pessoa (FR17.2)
    depends_on:
      - component: SharedKernel
        interaction: somas em centavos
        style: sync
      - component: Organizers
        interaction: confere o vínculo
        style: sync
      - component: Categories
        interaction: nomes das categorias
        style: sync
      - component: Ledger
        interaction: gastos do mês do organizador
        style: sync
    dependents:
      - component: WebApp
        interaction: topo, resumo e exportação do organizador
    external_dependencies: []
    entities: []

  - name: PersonalBalance
    summary: O patrimônio informado, o saldo acumulado da pessoa e as leituras do painel geral.
    behaviour: >
      Guarda o patrimônio informado (zero ou mais, nunca negativo) e o mês em que foi informado
      pela primeira vez, que é o início do saldo (FR2.1, FR2.2, premissa de requirements). Para
      cada mês desde o início, calcula saldo final = saldo anterior + entradas − minha parte nas
      saídas − aplicações + resgates (FR7.1). As entradas vêm do PersonalIncome; a minha parte
      soma todos os organizadores da pessoa: Pessoal 100%, Dividida pela cota do IncomeSplit (ou
      congelada), de quem lançou ou do membro nomeado depois de confirmado 100%, pendente,
      recusado ou pago com benefício zero, compra no cartão no mês da fatura (FR7.3). Com uma
      Divisão do mês em espera, a cota dos Divididos daquele organizador não entra e o mês sai
      marcado "parcial" com o motivo (premissa de requirements). Mudar o patrimônio ou qualquer
      dado de um mês passado muda aquele mês e os seguintes (FR2.3, FR7.5, NFR9). Monta as
      leituras do painel: saldo do mês, minha parte por organizador (que soma exatamente a minha
      parte do topo), por categoria e a lista do mês com organizador e categoria (FR8.2 a FR8.5),
      e a "minha parte" do topo de cada organizador (FR9.1). Soma o patrimônio total com as
      caixinhas do Savings (FR14.5). Lê e mostra só os dados da própria pessoa (FR17.1).
    responsibilities:
      - Patrimônio informado e início do saldo (FR2)
      - Saldo do mês e saldo acumulado (FR7)
      - Leituras do painel e a minha parte por organizador (FR8, FR9.1)
      - Patrimônio total (FR14.5)
    depends_on:
      - component: SharedKernel
        interaction: somas em centavos e meses
        style: sync
      - component: Account
        interaction: apaga o patrimônio em AccountDeleted
        style: event
      - component: Organizers
        interaction: organizadores e vínculos da pessoa
        style: sync
      - component: Categories
        interaction: nomes das categorias
        style: sync
      - component: Ledger
        interaction: gastos do mês nos organizadores da pessoa
        style: sync
      - component: IncomeSplit
        interaction: cotas da pessoa e Divisões em espera
        style: sync
      - component: PersonalIncome
        interaction: entradas do mês
        style: sync
      - component: Savings
        interaction: aplicações e resgates do mês e valor das caixinhas
        style: sync
    dependents:
      - component: WebApp
        interaction: painel geral, lista do mês e minha parte no topo do organizador
    external_dependencies:
      - name: PostgreSQL (Supabase, sa-east-1)
        kind: database
        purpose: patrimônio informado, isolado por dono
    entities:
      - name: StartingWealth
        identifier: personId
        attributes: [personId, amount, startMonth, informedAt, updatedAt]
        references:
          - entity: UserProfile
            owned_by: Account
            relationship: cada pessoa tem no máximo um patrimônio informado

  - name: Savings
    summary: As caixinhas de investimento da pessoa, com aplicações, resgates e atualização de valor.
    behaviour: >
      A pessoa cria caixinhas com nome (FR14.1). Aplicar soma à caixinha e tira do saldo do mês;
      resgatar devolve ao saldo e nunca passa do valor da caixinha; atualizar o valor (rendimento)
      muda só a caixinha (FR14.2 a FR14.4). Aplicar mais do que o saldo é permitido (FR7.4). Só
      arquiva caixinha com valor zero (FR14.6). Informa as aplicações e os resgates de cada mês e
      o valor atual das caixinhas. Tudo é da própria pessoa (FR17.1).
    responsibilities:
      - Caixinhas e o valor de cada uma (FR14)
      - Aplicações, resgates e atualizações por mês
    depends_on:
      - component: SharedKernel
        interaction: Money
        style: sync
      - component: Account
        interaction: apaga as caixinhas em AccountDeleted
        style: event
    dependents:
      - component: PersonalBalance
        interaction: aplicações, resgates e valor das caixinhas
      - component: WebApp
        interaction: tela de investimentos
    external_dependencies:
      - name: PostgreSQL (Supabase, sa-east-1)
        kind: database
        purpose: caixinhas e movimentos, isolados por dono
    entities:
      - name: SavingsBox
        identifier: boxId
        attributes: [boxId, personId, name, currentValue, archivedAt, createdAt]
        references:
          - entity: UserProfile
            owned_by: Account
            relationship: cada caixinha é de uma pessoa
      - name: SavingsMovement
        identifier: movementId
        attributes: [movementId, boxId, kind, amount, occurredOn, month]
        references:
          - entity: SavingsBox
            owned_by: Savings
            relationship: cada movimento é de uma caixinha

  - name: Benefits
    summary: Os benefícios VR e VA da pessoa, com recargas, saldo e onde foram gastos.
    behaviour: >
      A pessoa cadastra os benefícios (VR, VA), cada um com saldo próprio alimentado por recargas
      lançadas à mão (FR15.1). O saldo do benefício é a soma das recargas menos os gastos pagos
      com ele, que o Ledger guarda; pode ficar negativo sem bloquear nada (FR15.4). Mostra, por
      mês, onde o benefício foi gasto (organizador e categoria) e quantas vezes (FR15.3). Nada
      daqui entra no saldo, no patrimônio ou na Divisão (FR15.2). O Ledger não chama este
      componente: um gatilho no banco confere o dono do benefício (ADR-015). Tudo é da própria pessoa
      (FR17.1).
    responsibilities:
      - Benefícios e recargas (FR15.1)
      - Saldo do benefício (FR15.4)
      - Onde e quantas vezes o benefício foi usado (FR15.3)
    depends_on:
      - component: SharedKernel
        interaction: Money
        style: sync
      - component: Account
        interaction: apaga benefícios e recargas em AccountDeleted
        style: event
      - component: Ledger
        interaction: gastos pagos com cada benefício, por mês, organizador e categoria
        style: sync
    dependents:
      - component: WebApp
        interaction: tela de VR/VA, bloco do painel e campo "Pago com"
    external_dependencies:
      - name: PostgreSQL (Supabase, sa-east-1)
        kind: database
        purpose: benefícios e recargas, isolados por dono
    entities:
      - name: Benefit
        identifier: benefitId
        attributes: [benefitId, personId, kind, name, archivedAt, createdAt]
        references:
          - entity: UserProfile
            owned_by: Account
            relationship: cada benefício é de uma pessoa
      - name: BenefitRecharge
        identifier: rechargeId
        attributes: [rechargeId, benefitId, amount, rechargedOn]
        references:
          - entity: Benefit
            owned_by: Benefits
            relationship: cada recarga é de um benefício

  - name: UiKit
    summary: Componentes do design system Orçabeto, sem regras de negócio.
    behaviour: >
      Recebe valores prontos e devolve o que a pessoa digitou. Esta frente acrescenta
      PersonBalanceCard, OwnershipChoice, PendingList, MonthIncomeDialog, CardShareDialog,
      InvoiceView e PaidWithField e ajusta QuickAdd, TransactionRow e SplitPanel
      (`inception/refined-mockups/interaction-spec.md`). WCAG 2.1 AA, nada só pela cor (NFR6).
    responsibilities:
      - Componentes de interface novos e ajustados desta frente
      - Acessibilidade WCAG 2.1 AA (NFR6)
    depends_on:
      - component: SharedKernel
        interaction: formatação BRL e leitura do valor digitado
        style: sync
    dependents:
      - component: WebApp
        interaction: componentes das telas
    external_dependencies:
      - name: shadcn/ui, radix-ui e lucide
        kind: other
        purpose: primitivos de interface e ícones
    entities: []

  - name: WebApp
    summary: Rotas, Server Actions e a composição por requisição; sem regras próprias.
    behaviour: >
      Monta, dentro da transação da pessoa, os casos de uso de cada componente e as telas R1 a
      R14. Passa a abrir no painel geral (FR8.1), compõe a tela de Pendências a partir do Ledger
      (para confirmar e recusados), do IncomeSplit (Divisões em espera) e do Cards (convites)
      (FR8.6), e mostra o aceite dos textos legais antes das boas-vindas (FR3.3). Ao registrar
      um gasto pago com benefício, confere pela porta do Benefits que o benefício é da pessoa
      antes de chamar o Ledger.
    responsibilities:
      - Rotas, Server Actions e handlers
      - Composição do painel e das pendências
      - Ordem aceite, boas-vindas e painel
    depends_on:
      - component: SharedKernel
        interaction: Result para mensagens
        style: sync
      - component: Account
        interaction: aceite, boas-vindas, perfil e exclusão
        style: sync
      - component: Organizers
        interaction: organizadores, membros e convites
        style: sync
      - component: Categories
        interaction: categorias
        style: sync
      - component: Ledger
        interaction: registro rápido, edição, lista e pendências de confirmação
        style: sync
      - component: Cards
        interaction: cartões, fatura, pagamento, repasse e convites
        style: sync
      - component: PersonalIncome
        interaction: rendimentos, ajustes e entradas avulsas
        style: sync
      - component: IncomeSplit
        interaction: Divisão, consentimento e Divisões em espera
        style: sync
      - component: PersonalBalance
        interaction: painel geral e minha parte do organizador
        style: sync
      - component: Savings
        interaction: caixinhas
        style: sync
      - component: Benefits
        interaction: VR/VA e conferência do benefício ao lançar
        style: sync
      - component: MonthlyOverview
        interaction: topo, resumo e exportação do organizador
        style: sync
      - component: UiKit
        interaction: componentes das telas
        style: sync
    dependents: []
    external_dependencies:
      - name: Next.js na Vercel (gru1)
        kind: other
        purpose: rotas, Server Actions e renderização no servidor
    entities: []
```

## Component Diagram

```mermaid
flowchart TD
  WebApp --> PersonalBalance
  WebApp --> Cards
  WebApp --> Benefits
  WebApp --> Savings
  WebApp --> PersonalIncome
  WebApp --> IncomeSplit
  WebApp --> MonthlyOverview
  WebApp --> Ledger
  WebApp --> UiKit
  PersonalBalance -->|entradas do mes| PersonalIncome
  PersonalBalance -->|cotas e esperas| IncomeSplit
  PersonalBalance -->|gastos do mes| Ledger
  PersonalBalance -->|aplicacoes e caixinhas| Savings
  PersonalBalance -->|organizadores| Organizers
  PersonalBalance -->|nomes| Categories
  IncomeSplit -.->|so no banco: app.month_split| PersonalIncome
  IncomeSplit -->|gastos divididos| Ledger
  IncomeSplit -->|membros| Organizers
  Benefits -->|gastos pagos com o beneficio| Ledger
  Ledger -->|fechamento e permissao| Cards
  Ledger -->|vinculo| Organizers
  Ledger -->|categoria| Categories
  Cards -->|dividem organizador| Organizers
  MonthlyOverview -->|gastos| Ledger
  MonthlyOverview --> Organizers
  MonthlyOverview --> Categories
  Categories -->|vinculo| Organizers
  Categories -.->|uso, herdado| Ledger
  Organizers -.->|contagem, herdado| Ledger
  Organizers -.->|AccountDeleted| Account
  Cards -.->|AccountDeleted| Account
  PersonalIncome -.->|AccountDeleted| Account
  PersonalBalance -.->|AccountDeleted| Account
  Savings -.->|AccountDeleted| Account
  Benefits -.->|AccountDeleted| Account
```

Texto alternativo: o WebApp compõe todos os componentes. O PersonalBalance calcula o saldo e o painel lendo o PersonalIncome (entradas), o IncomeSplit (cotas e Divisões em espera), o Ledger (gastos), o Savings (aplicações e caixinhas), o Organizers e o Categories. O IncomeSplit lê a renda do PersonalIncome só dentro do banco. O Benefits lê os gastos pagos com o benefício no Ledger. O Ledger consulta o Cards para o fechamento e a permissão de usar um cartão. O Cards consulta o Organizers para saber quem divide um organizador. As setas tracejadas são as reações a AccountDeleted (cada componente apaga os dados da pessoa, depois do congelamento, ADR-018), as duas dependências herdadas da primeira entrega, de Organizers e Categories para o Ledger, e a leitura da renda pela Divisão, que acontece só dentro do banco e não é uma porta de código. O SharedKernel, usado por todos, ficou fora do desenho para não poluí-lo.

## Component Summary

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| SharedKernel | Dinheiro em centavos, meses, Result | — | todos | — |
| Account | Perfil, aceites, exclusão | SharedKernel | Organizers, PersonalIncome, PersonalBalance, Savings, Benefits, Cards, WebApp | UserProfile, PolicyAcceptance, AccountDeletionLog, RecoveryLinkUse |
| Organizers | Organizadores, vínculos, convites | SharedKernel, Account, Ledger | Categories, Ledger, IncomeSplit, MonthlyOverview, PersonalBalance, Cards, WebApp | Organizer, Membership, Invitation |
| Categories | Categorias de gasto | SharedKernel, Organizers, Ledger | Ledger, MonthlyOverview, PersonalBalance, WebApp | Category |
| Ledger | Gastos, "de quem é", confirmação, parcelas, cartão, benefício | SharedKernel, Organizers, Categories, Cards | Organizers, Categories, IncomeSplit, MonthlyOverview, PersonalBalance, Benefits, WebApp | Transaction, RecurringSeries, InstallmentPurchase |
| Cards | Cartões, compartilhamento, fatura, pagamento, repasse | SharedKernel, Account, Organizers | Ledger, WebApp | Card, CardShare, InvoicePayment, InvoiceTransfer |
| PersonalIncome | Fontes, ajustes, entradas avulsas | SharedKernel, Account | PersonalBalance, WebApp (e as funções restritas da Divisão, no banco) | IncomeSource, IncomeSourceAmount, MonthAdjustment, OneOffIncome |
| IncomeSplit | Divisão pela renda do perfil | SharedKernel, Organizers, Ledger (e as fontes do PersonalIncome, só no banco) | PersonalBalance, WebApp | IncomeSharingSettings, SplitSnapshot, SplitSnapshotShare |
| MonthlyOverview | Leituras do organizador, exportação | SharedKernel, Organizers, Categories, Ledger | WebApp | — |
| PersonalBalance | Patrimônio, saldo, painel | SharedKernel, Account, Organizers, Categories, Ledger, IncomeSplit, PersonalIncome, Savings | WebApp | StartingWealth |
| Savings | Caixinhas | SharedKernel, Account | PersonalBalance, WebApp | SavingsBox, SavingsMovement |
| Benefits | VR/VA | SharedKernel, Account, Ledger | WebApp | Benefit, BenefitRecharge |
| UiKit | Design system | SharedKernel | WebApp | — |
| WebApp | Rotas e composição | todos, menos ele mesmo | — | — |

## Entity Ownership

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| UserProfile | Account | personId | personId, displayName, theme, welcomeDeferredAt, createdAt | — |
| PolicyAcceptance | Account | acceptanceId | acceptanceId, personId, document, version, acceptedAt | UserProfile |
| AccountDeletionLog | Account | personId | personId, deletedAt | — |
| RecoveryLinkUse | Account | linkHash | linkHash, usedAt | — |
| Organizer | Organizers | organizerId | organizerId, name, kind, createdAt | — |
| Membership | Organizers | membershipId | membershipId, organizerId, personId, role, status, displayName, endedAt, endReason | Organizer, UserProfile |
| Invitation | Organizers | invitationId | invitationId, organizerId, emailHash, codeHash, expiresAt, status | Organizer |
| Category | Categories | categoryId | categoryId, organizerId, name, icon, archivedAt, isDefault | Organizer |
| Transaction | Ledger | transactionId | transactionId, organizerId, amount, categoryId, occurredOn, description, authorMembershipId, ownership, ownerMembershipId, confirmationStatus, confirmationAnsweredAt, paidWithBenefitId, cardId, invoiceMonth, idempotencyKey, recurringSeriesId, installmentPurchaseId, installmentNumber, createdAt | Organizer, Membership, Category, Card, Benefit |
| RecurringSeries | Ledger | seriesId | seriesId, organizerId, amount, categoryId, description, ownership, ownerMembershipId, confirmationStatus, paidWithBenefitId, dayOfMonth, startMonth, endMonth, authorMembershipId | Organizer, Membership, Category |
| InstallmentPurchase | Ledger | purchaseId | purchaseId, organizerId, totalAmount, installmentCount, cardId, purchasedOn, firstInvoiceMonth, categoryId, description, ownership, ownerMembershipId, confirmationStatus, authorMembershipId | Card, Organizer, Membership, Category |
| Card | Cards | cardId | cardId, ownerPersonId, name, closingDay, archivedAt, createdAt | UserProfile |
| CardShare | Cards | shareId | shareId, cardId, guestPersonId, status, invitedAt, answeredAt, endedAt, endReason | Card, UserProfile |
| InvoicePayment | Cards | paymentId | paymentId, cardId, invoiceMonth, amount, paidOn, recordedByPersonId | Card |
| InvoiceTransfer | Cards | transferId | transferId, cardId, invoiceMonth, amount, transferredOn, recordedByPersonId | Card |
| IncomeSource | PersonalIncome | sourceId | sourceId, personId, name, startMonth, endMonth, createdAt | UserProfile |
| IncomeSourceAmount | PersonalIncome | amountId | amountId, sourceId, fromMonth, defaultAmount | IncomeSource |
| MonthAdjustment | PersonalIncome | adjustmentId | adjustmentId, sourceId, month, amount | IncomeSource |
| OneOffIncome | PersonalIncome | oneOffId | oneOffId, personId, receivedOn, amount, description | UserProfile |
| IncomeSharingSettings | IncomeSplit | membershipId | membershipId, consentedAt, consentVersion, visibility | Membership |
| SplitSnapshot | IncomeSplit | snapshotId | snapshotId, organizerId, month, frozenAt, reason, splitTotal | Organizer |
| SplitSnapshotShare | IncomeSplit | shareId | shareId, snapshotId, membershipId, proportion, shareAmount | SplitSnapshot, Membership |
| StartingWealth | PersonalBalance | personId | personId, amount, startMonth, informedAt, updatedAt | UserProfile |
| SavingsBox | Savings | boxId | boxId, personId, name, currentValue, archivedAt, createdAt | UserProfile |
| SavingsMovement | Savings | movementId | movementId, boxId, kind, amount, occurredOn, month | SavingsBox |
| Benefit | Benefits | benefitId | benefitId, personId, kind, name, archivedAt, createdAt | UserProfile |
| BenefitRecharge | Benefits | rechargeId | rechargeId, benefitId, amount, rechargedOn | Benefit |

Saem nesta frente: `MonthlyIncome` (IncomeSplit) e os lançamentos de entrada do Ledger, descartados pela migração (FR4.2); `Card` deixa o Account e passa ao Cards.

## External Dependencies

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| Account | Supabase Auth | third-party-api | identidade e sessões |
| Account, Organizers, Categories, Ledger, Cards, PersonalIncome, IncomeSplit, PersonalBalance, Savings, Benefits | PostgreSQL (Supabase, sa-east-1) | database | dados de cada componente, com RLS ligada e forçada em toda tabela (por organizador, por pessoa ou por vínculo) |
| Cards | Função restrita da fatura no PostgreSQL | database | monta a fatura lendo as compras do cartão sem expor o Pessoal do outro |
| IncomeSplit | `app.month_split` e `app.freeze_split_on_exit` | database | únicos leitores da renda de outros membros; leem as fontes e os ajustes do PersonalIncome no banco |
| Ledger | Gatilho do benefício e `app.answer_expense_confirmation` | database | confere o dono do VR/VA e deixa a pessoa nomeada mudar só a confirmação (ADR-014, ADR-015) |
| UiKit | shadcn/ui, radix-ui, lucide | other | primitivos de interface e ícones |
| WebApp | Next.js na Vercel (gru1) | other | rotas e renderização no servidor |

## Rationale

| Component | Por que é um bloco separado |
|---|---|
| PersonalIncome | Dado da pessoa, não do organizador; muda na fatia 1 e tem regras próprias de histórico e ajuste (Q1, ADR-011) |
| Savings | Lógica própria (aplicar, resgatar, atualizar) e entrega na fatia 3; muda em ritmo diferente da renda (Q1, ADR-011) |
| Benefits | Saldo paralelo que nunca entra no saldo da pessoa; entrega na fatia 4 (Q1, ADR-011, ADR-015) |
| PersonalBalance | A fórmula do saldo e as leituras do painel são da pessoa e cruzam todos os organizadores; um lugar só para elas (Q2, ADR-012) |
| Cards | O cartão passa a ser compartilhado e a ter fatura, pagamento e repasse; um dono só para tudo isso (Q3, ADR-013) |
| Ledger (muda) | "De quem é" e confirmação nascem e morrem com o gasto (Q4, ADR-014) |
| IncomeSplit (muda) | Continua dono da regra da Divisão e dos consentimentos; só troca a fonte da renda (ADR-016) |
| MonthlyOverview (muda pouco) | Continua a visão do organizador, sem renda (ADR-012) |

**Ciclos.** Organizers e Categories dependem do Ledger (contagem antes de excluir o organizador e uso por categoria) e o Ledger depende deles: dois ciclos que vêm da primeira entrega, mantidos como estão. Esta frente acrescenta um terceiro, de três arestas: Ledger → Cards (fechamento e permissão) → Organizers (quem divide um organizador) → Ledger (contagem). O Cards entra nele por causa da aresta herdada Organizers → Ledger, não por chamar o Ledger, que ele nunca chama (ADR-013). Os três ciclos são resolvidos do mesmo jeito que os herdados: cada caso de uso recebe só o recorte da porta que usa (`Pick<…PortV1, …>`), montado na composição por requisição, e os dublês em memória implementam cada recorte isolado, sem montar o outro módulo. O Benefits lê o Ledger sem ser chamado por ele (ADR-015), e PersonalBalance, Savings e PersonalIncome não entram em ciclo nenhum (ADR-017).

### Alternatives Rejected

- **Um componente PersonalFinance único (Q1 B):** menos esqueleto, mas cresceria a cada fatia e misturaria regras que mudam em momentos diferentes.
- **Dados da pessoa no organizador Pessoal (Q1 C):** prenderia a renda e o saldo a um organizador e complicaria a exclusão e a RLS.
- **Estender o MonthlyOverview para a pessoa (Q2 B) ou separar um Dashboard (Q2 C):** o primeiro mistura duas visões; o segundo criaria um módulo fino demais.
- **Cartões no Account com CardInvoices (Q3 B) ou no Ledger (Q3 C):** dois donos para o cartão, ou um Ledger ainda maior com pagamentos que não são gastos.
- **ExpenseConfirmation à parte (Q4 B):** cada edição de gasto coordenaria dois donos.

Os detalhes de cada decisão estão em `decisions.md` (ADR-011 a ADR-018).
