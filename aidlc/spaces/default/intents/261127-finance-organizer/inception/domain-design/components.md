# Componentes — Organizador Financeiro Pessoal e Compartilhado

**Entradas:**
- Requisitos: `inception/requirements-analysis/requirements.md` (FR1–FR10, NFR1–NFR14).
- Histórias: `inception/user-stories/stories.md` (US1.1–US6.3).
- Base de conhecimento do código: `codekb/money-circle/architecture.md` (ainda não há código de aplicação; os totais do BalanceCard chegam prontos) e `codekb/money-circle/component-inventory.md` (padrões Button, BalanceCard, QuickAdd e TransactionRow do Orçabeto).
- Práticas: `inception/practices-discovery/team-practices.md` (código em inglês, interface em português, TypeScript estrito, fatia fina primeiro).
- Respostas: Q1–Q9 de `domain-design-questions.md`, confirmadas no resumo.

## Como ler este documento

Um componente é um bloco de software que vamos escrever, com regras e dados próprios. Banco de dados, autenticação, envio de email e bibliotecas de interface são dependências externas dos componentes, não componentes. Os nomes dos componentes estão em inglês porque viram nomes no código (`team-practices.md`).

**Estilo interno de cada componente de domínio (Q1).** Cada componente de domínio é um contexto delimitado no estilo DDD, com três camadas:
- **domínio**: entidades, objetos de valor e regras, em TypeScript puro, sem Supabase, sem framework e sem acesso a rede;
- **aplicação**: os casos de uso (por exemplo, "registrar lançamento"), que carregam e salvam pelo repositório e publicam os eventos do componente;
- **infraestrutura**: os adaptadores que implementam os repositórios sobre o banco.

Os casos de uso rodam no servidor da aplicação, com a sessão da própria pessoa. O navegador não fala direto com as tabelas. O Row Level Security continua em toda tabela como controle de acesso (regra do projeto, NFR3): ele é a segunda barreira, não o lugar das regras de negócio.

**Conversa entre componentes.** Uma chamada `sync` é um caso de uso de outro componente chamado diretamente. Um `event` é um fato publicado por um componente (por exemplo, `OrganizerDeleted`) ao qual outro reage. Os componentes nunca leem nem escrevem as tabelas uns dos outros; uma entidade de outro componente é referenciada só pelo identificador.

## Catálogo

```yaml
components:
  - name: SharedKernel
    summary: Objetos de valor usados por todos os contextos, como dinheiro em centavos e o mês no fuso de Brasília.
    behaviour: >
      Money guarda valores em centavos inteiros (nunca ponto flutuante), aceita de 1 centavo
      até R$ 9.999.999,99 quando representa um lançamento e oferece soma, subtração e divisão
      em partes que somam exatamente o total, com a sobra de centavos posicionada por uma regra
      informada por quem chama (última parcela, membro de maior proporção). MonthRef representa
      um mês no fuso America/Sao_Paulo e converte uma data e hora para o mês certo (23h30 de
      30/11 é novembro). Também traz o dia efetivo num mês ("dia 31" vira o último dia em meses
      curtos) e a formatação BRL com Intl.NumberFormat pt-BR. Não guarda dados.
    responsibilities:
      - Objeto de valor Money em centavos inteiros (NFR5)
      - Objeto de valor MonthRef no fuso America/Sao_Paulo (FR7.6)
      - Regra de dia efetivo no mês, usada por recorrentes e pelo fechamento de cartão (FR4.2, FR5.3)
      - Divisão exata de um valor em partes que somam o total (FR5.4, FR8.5, FR7.2)
      - Formatação de valores em R$ 1.234,56 (FR10.1)
    depends_on: []
    dependents:
      - component: Account
        interaction: usa Money e MonthRef
      - component: Organizers
        interaction: usa MonthRef para o vencimento de convites e datas
      - component: Categories
        interaction: usa identificadores e tipos comuns
      - component: Ledger
        interaction: usa Money, MonthRef e o dia efetivo no mês
      - component: MonthlyOverview
        interaction: usa Money, MonthRef e a divisão exata de percentuais
      - component: IncomeSplit
        interaction: usa Money e a divisão exata das cotas
      - component: UiKit
        interaction: usa a formatação de valores e a leitura do valor digitado
    external_dependencies: []
    entities: []

  - name: Account
    summary: A pessoa, o seu acesso, o aceite da política, os seus cartões e a exclusão da conta.
    behaviour: >
      Cria a conta com email e senha (com confirmação de email) ou com Google, tratando os dois
      como a mesma pessoa quando o email é o mesmo (FR1.1, FR1.2). Recupera a senha por link de
      uso único (FR1.3). A sessão expira após 30 dias sem uso, e sair invalida a sessão no
      aparelho (FR1.4, FR1.5, NFR14). Uma conta não é criada sem o aceite da política e dos
      termos, registrado com data e versão (FR9.3). Na primeira entrada publica AccountActivated,
      uma única vez por pessoa. Cartões são da pessoa: nome e dia de fechamento entre 1 e 31
      (FR5.1). Excluir a conta exige digitar "EXCLUIR", apaga perfil, aceites e cartões e
      publica AccountDeleted para que os outros contextos apaguem ou anonimizem o que é deles
      (FR9.2). Mensagens de erro de cadastro não revelam se um email já existe (AC1.1.3).
      Dados pessoais nunca vão para logs (NFR7, NFR13).
    responsibilities:
      - Cadastro, entrada, recuperação de senha, sessão e saída (FR1.1–FR1.5)
      - Perfil da pessoa (nome de exibição e email verificado)
      - Aceite da política de privacidade e dos termos (FR9.3)
      - Cartões da pessoa (FR5.1)
      - Exclusão da conta, conduzindo a limpeza nos outros contextos (FR9.2)
      - Canal de contato para pedidos de titulares (FR9.4)
    depends_on:
      - component: SharedKernel
        interaction: objetos de valor comuns
        style: sync
    dependents:
      - component: Organizers
        interaction: consulta o nome e o email verificado da pessoa e reage a AccountActivated e AccountDeleted
      - component: Ledger
        interaction: consulta o dia de fechamento do cartão escolhido numa compra parcelada
      - component: SignInArea
        interaction: casos de uso de cadastro, entrada, recuperação e saída
      - component: RecordArea
        interaction: lista os cartões e cadastra um cartão sem sair do registro (AC2.12.4)
      - component: ProfileArea
        interaction: perfil, cartões, privacidade e exclusão da conta
    external_dependencies:
      - name: Supabase Auth
        kind: third-party-api
        purpose: autenticação por email e senha e por Google, emails de confirmação e de recuperação, sessão
      - name: PostgreSQL (Supabase, região de São Paulo)
        kind: database
        purpose: perfil, aceites e cartões, com Row Level Security por pessoa
    entities:
      - name: UserProfile
        identifier: personId
        attributes: [personId, displayName, email, activatedAt, createdAt]
      - name: PolicyAcceptance
        identifier: acceptanceId
        attributes: [acceptanceId, personId, policyVersion, termsVersion, acceptedAt]
      - name: Card
        identifier: cardId
        attributes: [cardId, personId, name, closingDay, createdAt]

  - name: Organizers
    summary: Os organizadores, quem participa de cada um e os convites; base de todo o isolamento de dados.
    behaviour: >
      Ao receber AccountActivated, cria o espaço pessoal "Pessoal" uma única vez (FR1.6,
      AC1.5.2). Cria um organizador só com o nome, tendo quem cria como dono (FR6.1). Dono e
      membros convidam por email; o convite pode ser reenviado ou cancelado e expira em 7 dias
      (FR6.2). O convite só é aceito por quem entra com o email convidado (FR6.3). Todo membro
      pode registrar e alterar lançamentos; só o dono remove membros e apaga o organizador
      (FR6.4). Sair, ser removido ou excluir a conta transforma a participação em "ex-membro":
      ela perde o vínculo com a pessoa e o nome de exibição, mas continua existindo para que os
      lançamentos que apontam para ela não mudem (FR6.5, FR9.2). O dono não sai sem apagar o
      organizador; se o dono excluir a conta, a posse passa ao membro ativo mais antigo e, sem
      outros membros, o organizador é apagado (premissa dos requisitos). Ao apagar um
      organizador publica OrganizerDeleted, com a contagem de lançamentos e membros mostrada antes
      na confirmação (FR6.6). Guarda o último organizador usado por cada pessoa (FR2.1). A
      participação ativa é o que as regras de Row Level Security de todas as tabelas de
      organizador consultam: quem não é membro não vê, não lista, não exporta e não altera nada,
      e recebe "não encontrado" (FR6.8, NFR3).
    responsibilities:
      - Espaço pessoal criado no primeiro acesso (FR1.6)
      - Criar, listar e apagar organizadores (FR6.1, FR6.6, FR6.7)
      - Participações, papéis de dono e membro, saída e remoção (FR6.4, FR6.5)
      - Convites por email, com reenvio, cancelamento e expiração (FR6.2, FR6.3)
      - Último organizador usado pela pessoa (FR2.1, FR2.2)
      - Regra de pertencimento usada pelo isolamento de dados (FR6.8, NFR3)
    depends_on:
      - component: Account
        interaction: reage a AccountActivated (espaço pessoal) e a AccountDeleted (ex-membro, posse, apagar o pessoal) e consulta o nome e o email verificado para convites e participações
        style: event
      - component: SharedKernel
        interaction: datas, mês e identificadores comuns
        style: sync
    dependents:
      - component: Categories
        interaction: confere a participação e reage a OrganizerCreated e OrganizerDeleted
      - component: Ledger
        interaction: confere a participação, identifica o autor e reage a OrganizerDeleted
      - component: MonthlyOverview
        interaction: lista os organizadores da pessoa e os nomes para a exportação
      - component: IncomeSplit
        interaction: lista os membros ativos e reage a MembershipEnded e OrganizerDeleted
      - component: RecordArea
        interaction: organizadores da pessoa e o último usado
      - component: OrganizeArea
        interaction: seletor, criação, membros, convites, saída, remoção e exclusão
    external_dependencies:
      - name: PostgreSQL (Supabase, região de São Paulo)
        kind: database
        purpose: organizadores, participações e convites, com Row Level Security por participação
      - name: Serviço de envio de email
        kind: third-party-api
        purpose: enviar e reenviar o email de convite
    entities:
      - name: Organizer
        identifier: organizerId
        attributes: [organizerId, name, kind, createdAt]
      - name: Membership
        identifier: membershipId
        attributes: [membershipId, organizerId, personId, displayName, role, status, joinedAt, endedAt, lastUsedAt]
        references:
          - entity: UserProfile
            owned_by: Account
            relationship: cada participação ativa pertence a uma pessoa; ao virar ex-membro, o vínculo e o nome são apagados
      - name: Invitation
        identifier: invitationId
        attributes: [invitationId, organizerId, invitedEmail, invitedByMembershipId, status, tokenHash, expiresAt, createdAt]

  - name: Categories
    summary: As categorias de despesa e de receita de cada organizador e a ordem em que aparecem no registro.
    behaviour: >
      Ao receber OrganizerCreated, cria a lista padrão de categorias de despesa e de receita
      (FR3.1). Membros criam, renomeiam e arquivam categorias no seu organizador; nomes repetidos
      sem diferença de maiúsculas e minúsculas são recusados com "Essa categoria já existe"
      (FR3.2, AC2.8.3). Uma categoria arquivada sai das opções de registro, mas continua
      disponível para mostrar lançamentos e resumos antigos (FR3.3). A regra de ordem do
      registro rápido mostra as 5 categorias mais usadas pela pessoa naquele organizador,
      recebendo do registro as contagens de uso; sem uso, vale a ordem da lista padrão (FR3.4,
      AC2.7.3). Ao receber OrganizerDeleted, apaga as categorias daquele organizador.
    responsibilities:
      - Lista padrão de categorias por organizador (FR3.1)
      - Criar, renomear e arquivar categorias (FR3.2, FR3.3)
      - Ordem das 5 mais usadas no registro rápido (FR3.4)
      - Informar se uma categoria está ativa e de que tipo é (despesa ou receita)
    depends_on:
      - component: Organizers
        interaction: reage a OrganizerCreated e OrganizerDeleted e confere a participação antes de alterar categorias
        style: event
      - component: SharedKernel
        interaction: identificadores e tipos comuns
        style: sync
    dependents:
      - component: Ledger
        interaction: confere se a categoria é ativa, do organizador e do tipo do lançamento
      - component: MonthlyOverview
        interaction: nomes das categorias, inclusive arquivadas
      - component: RecordArea
        interaction: categorias ativas na ordem do registro rápido
      - component: OrganizeArea
        interaction: criar, renomear e arquivar categorias
    external_dependencies:
      - name: PostgreSQL (Supabase, região de São Paulo)
        kind: database
        purpose: categorias, com Row Level Security por participação no organizador
    entities:
      - name: Category
        identifier: categoryId
        attributes: [categoryId, organizerId, name, kind, isDefault, sortOrder, archivedAt]
        references:
          - entity: Organizer
            owned_by: Organizers
            relationship: cada categoria pertence a um organizador

  - name: Ledger
    summary: Os lançamentos, com as séries recorrentes e as compras parceladas que os geram.
    behaviour: >
      Registra despesa ou receita com valor em centavos, categoria, data (padrão hoje),
      descrição de até 140 caracteres e organizador (padrão o último usado) (FR2.1, FR2.2).
      Cada registro carrega uma chave de idempotência gerada pelo formulário, de modo que tocar
      duas vezes ou repetir após uma resposta perdida não duplica (FR2.7, AC2.6.3). Permite
      desfazer o registro (FR2.3), editar e excluir (FR2.4). O autor é a participação, não a
      pessoa (FR2.5, FR6.5). Cada despesa de organizador compartilhado é "dividida" (padrão) ou
      "individual" (FR8.4). Uma série recorrente grava cada ocorrência como lançamento, de forma
      idempotente, na primeira vez que um mês é aberto, no dia efetivo do mês (FR4.1, FR4.2);
      "só este mês" edita uma ocorrência e "este e os próximos" muda a série a partir daquele
      mês, sem tocar os meses anteriores (FR4.3); encerrar a partir de um mês remove as
      ocorrências a partir dele (FR4.4). Uma compra parcelada de 2 a 24 vezes grava todas as
      parcelas no registro: a primeira cai na fatura que fecha no mês da compra quando a data é
      até o fechamento do cartão, e na seguinte quando é depois; cada parcela é o total dividido
      e arredondado para baixo, com a sobra na última, marcada "n/N" (FR5.2–FR5.5); a prévia
      mostra parcelas e meses antes de registrar (FR5.6); editar ou excluir atua em todas as
      parcelas (FR5.7). Informa as contagens de uso por categoria, os lançamentos do mês e o
      total de despesas divididas de um mês. Ao receber OrganizerDeleted, apaga os lançamentos,
      séries e compras daquele organizador.
    responsibilities:
      - Registrar, desfazer, editar e excluir lançamentos sem duplicar (FR2.1–FR2.7)
      - Marca "dividida" ou "individual" (FR8.4)
      - Séries recorrentes e as suas ocorrências (FR4.1–FR4.5)
      - Compras parceladas e as suas parcelas (FR5.2–FR5.7)
      - Lista de lançamentos do mês, do mais recente ao mais antigo (FR7.5)
      - Contagens de uso por categoria e total de despesas divididas do mês
    depends_on:
      - component: Organizers
        interaction: confere a participação, identifica a participação autora, atualiza o último organizador usado e reage a OrganizerDeleted
        style: sync
      - component: Categories
        interaction: confere se a categoria é ativa, do organizador e do tipo do lançamento
        style: sync
      - component: Account
        interaction: lê o dia de fechamento do cartão no momento de registrar uma compra parcelada
        style: sync
      - component: SharedKernel
        interaction: Money, MonthRef, dia efetivo no mês e divisão exata das parcelas
        style: sync
    dependents:
      - component: MonthlyOverview
        interaction: lê os lançamentos do mês já com os recorrentes gravados
      - component: IncomeSplit
        interaction: lê o total de despesas divididas do mês
      - component: RecordArea
        interaction: registrar, desfazer, prévia de parcelas e contagens de uso por categoria
      - component: TrackArea
        interaction: lista do mês, edição e exclusão
    external_dependencies:
      - name: PostgreSQL (Supabase, região de São Paulo)
        kind: database
        purpose: lançamentos, séries e compras, com Row Level Security por participação no organizador
    entities:
      - name: Transaction
        identifier: transactionId
        attributes: [transactionId, organizerId, kind, amount, categoryId, occurredOn, description, authorMembershipId, splitMode, idempotencyKey, recurringSeriesId, installmentPurchaseId, installmentNumber, createdAt]
        references:
          - entity: Organizer
            owned_by: Organizers
            relationship: cada lançamento pertence a um organizador
          - entity: Membership
            owned_by: Organizers
            relationship: cada lançamento foi registrado por uma participação, que pode ter virado ex-membro
          - entity: Category
            owned_by: Categories
            relationship: cada lançamento tem uma categoria, que pode estar arquivada
      - name: RecurringSeries
        identifier: seriesId
        attributes: [seriesId, organizerId, kind, amount, categoryId, description, splitMode, dayOfMonth, startMonth, endMonth, lastMaterializedMonth, authorMembershipId]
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
        attributes: [purchaseId, organizerId, totalAmount, installmentCount, cardId, purchasedOn, firstInstallmentMonth, categoryId, description, splitMode, authorMembershipId]
        references:
          - entity: Card
            owned_by: Account
            relationship: cada compra parcelada foi feita num cartão da pessoa; as parcelas gravadas não dependem do cartão depois do registro
          - entity: Organizer
            owned_by: Organizers
            relationship: cada compra parcelada pertence a um organizador
          - entity: Membership
            owned_by: Organizers
            relationship: cada compra parcelada foi registrada por uma participação
          - entity: Category
            owned_by: Categories
            relationship: cada compra parcelada usa uma categoria

  - name: MonthlyOverview
    summary: Bloco de leitura, sem dados próprios, com o resumo do mês, os 6 meses, o saldo do seletor e a exportação.
    behaviour: >
      Calcula, a partir dos lançamentos, o saldo, as entradas (+) e as saídas (−) do mês
      escolhido (FR7.1), os gastos por categoria com valor e percentual, com percentuais que
      somam 100% e a diferença de arredondamento em "Outras" (FR7.2), as entradas e saídas dos
      últimos 6 meses (FR7.3) e o saldo do mês de cada organizador da pessoa para o seletor
      (FR6.7). Meses são contados no fuso de Brasília (FR7.6). Os totais chegam prontos ao
      BalanceCard (codekb `architecture.md`). Exporta em CSV os lançamentos de todos os
      organizadores da pessoa, com data, organizador, tipo, categoria, valor, descrição e quem
      registrou, sem nenhuma renda, e com células começando por "=", "+", "-" ou "@" tratadas
      como texto (FR9.1, AC6.1.3). Os totais usam consultas agregadas no banco, sempre sob
      Row Level Security, para caber em 3 segundos no 4G (NFR1).
    responsibilities:
      - Saldo, entradas e saídas do mês (FR7.1)
      - Gastos por categoria com percentuais exatos (FR7.2)
      - Entradas e saídas dos últimos 6 meses (FR7.3)
      - Saldo do mês por organizador no seletor (FR6.7)
      - Exportação CSV sem renda (FR9.1)
    depends_on:
      - component: Ledger
        interaction: lê os lançamentos e os agregados do mês, com os recorrentes já gravados
        style: sync
      - component: Organizers
        interaction: lista os organizadores da pessoa e os nomes das participações para a exportação
        style: sync
      - component: Categories
        interaction: nomes das categorias, inclusive arquivadas
        style: sync
      - component: SharedKernel
        interaction: Money, MonthRef e divisão exata dos percentuais
        style: sync
    dependents:
      - component: TrackArea
        interaction: resumo, categorias e 6 meses
      - component: OrganizeArea
        interaction: saldo do mês de cada organizador no seletor
      - component: ProfileArea
        interaction: exportação CSV
    external_dependencies:
      - name: PostgreSQL (Supabase, região de São Paulo)
        kind: database
        purpose: consultas agregadas de leitura sobre os lançamentos, sob Row Level Security
    entities: []

  - name: IncomeSplit
    summary: A renda mensal de cada membro, quem pode vê-la e as cotas da divisão proporcional.
    behaviour: >
      Só existe em organizadores com 2 ou mais membros ativos (FR8.1, FR8.9). Cada membro
      informa a sua renda do mês, maior que zero, com a do mês anterior sugerida (FR8.2, FR8.8)
      e o aviso de quem ainda não informou (FR8.2). Cada membro escolhe se os outros veem o valor
      ou só a proporção; o padrão é só a proporção, e com exatamente 2 membros aparece o aviso de
      que o outro pode calcular a renda pela proporção (FR8.3). A regra da divisão mora no domínio
      deste componente (Q8): proporção é a renda sobre a soma das rendas, cota é o total de
      despesas divididas vezes a proporção, arredondada em centavos, com a sobra no membro de
      maior proporção e, no empate, em quem informou primeiro (FR8.5). Enquanto falta a renda de
      alguém, não há cota e o resultado diz quem falta (FR8.6). Alterar uma renda passada
      recalcula aquele mês depois de um aviso (FR8.7). A renda só é lida pelo próprio membro
      pelo Row Level Security; para calcular, este componente usa um único acesso restrito que lê
      as rendas do organizador apenas para a divisão e devolve só proporções, "informada" ou
      "falta", cotas e o valor de quem escolheu mostrar. A renda escondida nunca sai do servidor,
      nunca entra em logs e nunca vai para a exportação (NFR7, NFR13). A base legal do uso da
      renda fica registrada (NFR7). Ao receber MembershipEnded ou OrganizerDeleted, apaga a renda
      e a preferência daquela participação.
    responsibilities:
      - Renda mensal por membro, com sugestão do mês anterior (FR8.1, FR8.2, FR8.8)
      - Preferência de visibilidade da renda e registro da base legal (FR8.3, NFR7)
      - Cálculo da proporção e das cotas do mês (FR8.5, FR8.6, FR8.7)
      - Aviso de renda pendente dentro do produto (FR8.2)
      - Acesso restrito às rendas só para o cálculo
    depends_on:
      - component: Organizers
        interaction: lista os membros ativos do organizador e reage a MembershipEnded e OrganizerDeleted
        style: sync
      - component: Ledger
        interaction: lê o total de despesas divididas do mês
        style: sync
      - component: SharedKernel
        interaction: Money, MonthRef e divisão exata das cotas
        style: sync
    dependents:
      - component: SplitArea
        interaction: informar renda, escolher visibilidade e ver as cotas
    external_dependencies:
      - name: PostgreSQL (Supabase, região de São Paulo)
        kind: database
        purpose: renda e preferências, legíveis só pelo dono, mais o acesso restrito usado apenas pelo cálculo
    entities:
      - name: MonthlyIncome
        identifier: incomeId
        attributes: [incomeId, organizerId, membershipId, month, amount, reportedAt, updatedAt]
        references:
          - entity: Membership
            owned_by: Organizers
            relationship: cada renda é de uma participação ativa num mês
          - entity: Organizer
            owned_by: Organizers
            relationship: cada renda vale para um organizador compartilhado
      - name: IncomeSharingSettings
        identifier: membershipId
        attributes: [membershipId, organizerId, visibility, legalBasisAcceptedAt]
        references:
          - entity: Membership
            owned_by: Organizers
            relationship: cada participação tem uma preferência de visibilidade

  - name: UiKit
    summary: Camada comum de interface com os padrões do Orçabeto, sem regras de negócio.
    behaviour: >
      Implementa sobre os primitivos do shadcn/ui os padrões do design system: Button,
      BalanceCard, QuickAdd e TransactionRow (codekb `component-inventory.md`), e os novos, como o
      seletor de organizador, o painel de divisão, a lista de membros e os estados de vazio,
      carregando e erro (FR10.3). Recebe valores prontos e devolve o que a pessoa digitou; não
      conhece organizadores, lançamentos nem regras. Interface em português, celular primeiro,
      sinal + e − além da cor e WCAG 2.1 AA (FR10.1, FR10.2, FR7.1, NFR8).
    responsibilities:
      - Padrões do Orçabeto implementados como componentes de interface
      - Campo de valor que nunca passa de 2 casas decimais (AC2.1.3)
      - Estados de vazio, carregando e erro (FR10.3)
      - Acessibilidade WCAG 2.1 AA (NFR8)
    depends_on:
      - component: SharedKernel
        interaction: formatação em R$ e leitura do valor digitado em centavos
        style: sync
    dependents:
      - component: SignInArea
        interaction: formulários e botões
      - component: RecordArea
        interaction: QuickAdd, campo de valor e prévia de parcelas
      - component: TrackArea
        interaction: BalanceCard, TransactionRow e gráficos com tabela equivalente
      - component: OrganizeArea
        interaction: seletor de organizador e lista de membros
      - component: SplitArea
        interaction: painel de divisão
      - component: ProfileArea
        interaction: formulários, confirmação de exclusão
    external_dependencies:
      - name: shadcn/ui e tokens do Orçabeto
        kind: other
        purpose: primitivos de interface e tokens de cor, tipografia e espaçamento
      - name: Ícones lucide
        kind: other
        purpose: ícones de categoria
    entities: []

  - name: SignInArea
    summary: Telas de entrar, criar conta, confirmar email e recuperar senha.
    behaviour: >
      Mostra o cadastro com email e senha, a entrada com Google, a confirmação de email com
      reenvio e a recuperação de senha, com a política e os termos legíveis sem perder o que foi
      digitado (FR1.1–FR1.3, FR9.3, AC1.6.1). Sem regras próprias: chama os casos de uso de
      Account.
    responsibilities:
      - Telas de cadastro, entrada, confirmação e recuperação
    depends_on:
      - component: Account
        interaction: cadastro, entrada, recuperação e aceite da política
        style: sync
      - component: UiKit
        interaction: componentes de interface
        style: sync
    dependents: []
    external_dependencies: []
    entities: []

  - name: RecordArea
    summary: O registro rápido de lançamentos, com recorrência e parcelamento.
    behaviour: >
      Abre o QuickAdd com Saída, hoje e o último organizador já preenchidos; o caminho mínimo é
      valor, categoria e Registrar (FR2.2). Mostra as categorias na ordem do registro rápido,
      oferece "Repetir todo mês", o parcelamento com prévia e o cadastro de cartão sem perder o
      que foi digitado (FR4.1, FR5.2, FR5.6, AC2.12.4), o aviso "Gasto registrado." com Desfazer
      por 5 segundos (FR2.3) e a manutenção do formulário com "Tentar de novo" quando a conexão
      falha (FR2.6). Gera a chave de idempotência de cada envio. Sem regras próprias.
    responsibilities:
      - Tela de registro rápido e de edição de lançamento
    depends_on:
      - component: Ledger
        interaction: registrar, desfazer, prévia das parcelas e contagens de uso
        style: sync
      - component: Categories
        interaction: categorias ativas na ordem do registro rápido
        style: sync
      - component: Organizers
        interaction: organizadores da pessoa e o último usado
        style: sync
      - component: Account
        interaction: cartões da pessoa e cadastro de cartão
        style: sync
      - component: UiKit
        interaction: QuickAdd e campo de valor
        style: sync
    dependents: []
    external_dependencies: []
    entities: []

  - name: TrackArea
    summary: As telas de acompanhar o mês: início, resumo e lista de lançamentos.
    behaviour: >
      Mostra o saldo do mês, o resumo por categoria com leitura por leitor de tela, os 6 meses
      com tabela equivalente e a lista de lançamentos com as marcas "recorrente", "n/N" e
      "dividida/individual", com navegação entre meses (FR7.1–FR7.5, NFR8). Abre a edição e a
      exclusão de um lançamento (FR2.4). Sem regras próprias.
    responsibilities:
      - Telas de início, resumo e lançamentos do mês
    depends_on:
      - component: MonthlyOverview
        interaction: resumo, categorias e 6 meses
        style: sync
      - component: Ledger
        interaction: lista do mês, edição e exclusão
        style: sync
      - component: UiKit
        interaction: BalanceCard, TransactionRow e gráficos
        style: sync
    dependents: []
    external_dependencies: []
    entities: []

  - name: OrganizeArea
    summary: O seletor de organizadores e as telas de membros, convites e categorias.
    behaviour: >
      Mostra o seletor no topo com o saldo do mês de cada organizador e a criação de um novo
      (FR6.7, FR6.1), a aba Membros com convites, saída e remoção (só para o dono) (FR6.2–FR6.5),
      a exclusão do organizador com a confirmação de quantos lançamentos e membros (FR6.6) e a
      gestão das categorias do organizador (FR3.2). Sem regras próprias.
    responsibilities:
      - Seletor de organizadores e telas de membros, convites e categorias
    depends_on:
      - component: Organizers
        interaction: organizadores, membros e convites
        style: sync
      - component: MonthlyOverview
        interaction: saldo do mês de cada organizador
        style: sync
      - component: Categories
        interaction: criar, renomear e arquivar categorias
        style: sync
      - component: UiKit
        interaction: seletor e lista de membros
        style: sync
    dependents: []
    external_dependencies: []
    entities: []

  - name: SplitArea
    summary: A aba Divisão: informar a renda, escolher quem vê e ver as cotas.
    behaviour: >
      Aparece só em organizadores com 2 ou mais membros (FR8.9). Mostra "Informar minha renda"
      com a sugestão do mês anterior, a escolha de visibilidade com o aviso para 2 membros, as
      proporções e cotas, quem falta e o aviso antes de mudar um mês passado (FR8.1–FR8.7). Sem
      regras próprias.
    responsibilities:
      - Tela da divisão proporcional à renda
    depends_on:
      - component: IncomeSplit
        interaction: informar renda, visibilidade e cotas
        style: sync
      - component: UiKit
        interaction: painel de divisão
        style: sync
    dependents: []
    external_dependencies: []
    entities: []

  - name: ProfileArea
    summary: O Perfil: dados da pessoa, cartões, privacidade, exportação, sair e excluir a conta.
    behaviour: >
      Mostra o perfil, os cartões (FR5.1), "Privacidade e dados" com o canal de contato para
      pedidos de titulares (FR9.4), a exportação CSV (FR9.1), sair (FR1.5) e a exclusão da conta
      com confirmação por "EXCLUIR" (FR9.2). Sem regras próprias.
    responsibilities:
      - Telas de perfil, cartões, privacidade, exportação e exclusão
    depends_on:
      - component: Account
        interaction: perfil, cartões, sair e excluir a conta
        style: sync
      - component: MonthlyOverview
        interaction: exportação CSV
        style: sync
      - component: UiKit
        interaction: formulários e confirmação
        style: sync
    dependents: []
    external_dependencies: []
    entities: []
```

## Component Diagram

```mermaid
flowchart TD
    SignInArea["SignInArea"]
    RecordArea["RecordArea"]
    TrackArea["TrackArea"]
    OrganizeArea["OrganizeArea"]
    SplitArea["SplitArea"]
    ProfileArea["ProfileArea"]
    UiKit["UiKit"]
    MonthlyOverview["MonthlyOverview"]
    IncomeSplit["IncomeSplit"]
    Ledger["Ledger"]
    Categories["Categories"]
    Organizers["Organizers"]
    Account["Account"]
    SharedKernel["SharedKernel"]

    SignInArea -->|"cadastro e entrada"| Account
    SignInArea -->|"interface"| UiKit
    RecordArea -->|"registrar e desfazer"| Ledger
    RecordArea -->|"categorias ordenadas"| Categories
    RecordArea -->|"último organizador"| Organizers
    RecordArea -->|"cartões"| Account
    RecordArea -->|"QuickAdd"| UiKit
    TrackArea -->|"resumo do mês"| MonthlyOverview
    TrackArea -->|"lista e edição"| Ledger
    TrackArea -->|"BalanceCard e TransactionRow"| UiKit
    OrganizeArea -->|"organizadores e convites"| Organizers
    OrganizeArea -->|"saldo no seletor"| MonthlyOverview
    OrganizeArea -->|"gerir categorias"| Categories
    OrganizeArea -->|"seletor"| UiKit
    SplitArea -->|"renda e cotas"| IncomeSplit
    SplitArea -->|"painel de divisão"| UiKit
    ProfileArea -->|"perfil e exclusão"| Account
    ProfileArea -->|"exportação CSV"| MonthlyOverview
    ProfileArea -->|"formulários"| UiKit
    UiKit -->|"formatação em R$"| SharedKernel
    MonthlyOverview -->|"lançamentos do mês"| Ledger
    MonthlyOverview -->|"organizadores da pessoa"| Organizers
    MonthlyOverview -->|"nomes de categorias"| Categories
    MonthlyOverview -->|"Money e MonthRef"| SharedKernel
    IncomeSplit -->|"membros ativos; evento MembershipEnded"| Organizers
    IncomeSplit -->|"total dividido do mês"| Ledger
    IncomeSplit -->|"divisão exata"| SharedKernel
    Ledger -->|"participação e autor"| Organizers
    Ledger -->|"categoria válida"| Categories
    Ledger -->|"fechamento do cartão"| Account
    Ledger -->|"Money e dia efetivo"| SharedKernel
    Categories -.->|"evento OrganizerCreated e OrganizerDeleted"| Organizers
    Categories -->|"tipos comuns"| SharedKernel
    Organizers -.->|"evento AccountActivated e AccountDeleted"| Account
    Organizers -->|"datas e mês"| SharedKernel
    Account -->|"Money e MonthRef"| SharedKernel
```

<!-- Text fallback: seis áreas de tela (SignInArea, RecordArea, TrackArea, OrganizeArea, SplitArea, ProfileArea) chamam os componentes de domínio da sua área e a camada UiKit. MonthlyOverview lê Ledger, Organizers e Categories. IncomeSplit lê Organizers e Ledger. Ledger chama Organizers, Categories e Account. Categories reage a eventos de Organizers, e Organizers reage a eventos de Account. Todos os componentes de domínio e a UiKit usam o SharedKernel. Setas cheias são chamadas diretas; setas tracejadas são reações a eventos, apontando para quem publica. Não há ciclos. -->

## Component Summary

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| SharedKernel | Dinheiro em centavos, mês no fuso de Brasília, divisão exata, formatação em R$ | — | Account, Organizers, Categories, Ledger, MonthlyOverview, IncomeSplit, UiKit | — |
| Account | Pessoa, acesso, aceite da política, cartões e exclusão da conta | SharedKernel | Organizers, Ledger, SignInArea, RecordArea, ProfileArea | UserProfile, PolicyAcceptance, Card |
| Organizers | Organizadores, participações, convites, espaço pessoal, base do isolamento | Account (evento), SharedKernel | Categories, Ledger, MonthlyOverview, IncomeSplit, RecordArea, OrganizeArea | Organizer, Membership, Invitation |
| Categories | Categorias por organizador e ordem do registro rápido | Organizers (evento), SharedKernel | Ledger, MonthlyOverview, RecordArea, OrganizeArea | Category |
| Ledger | Lançamentos, recorrentes e parcelados | Organizers, Categories, Account, SharedKernel | MonthlyOverview, IncomeSplit, RecordArea, TrackArea | Transaction, RecurringSeries, InstallmentPurchase |
| MonthlyOverview | Resumo do mês, 6 meses, saldo do seletor e exportação CSV | Ledger, Organizers, Categories, SharedKernel | TrackArea, OrganizeArea, ProfileArea | — |
| IncomeSplit | Renda mensal, visibilidade e cotas | Organizers, Ledger, SharedKernel | SplitArea | MonthlyIncome, IncomeSharingSettings |
| UiKit | Padrões do Orçabeto sem regras de negócio | SharedKernel | SignInArea, RecordArea, TrackArea, OrganizeArea, SplitArea, ProfileArea | — |
| SignInArea | Telas de entrar e criar conta | Account, UiKit | — | — |
| RecordArea | Registro rápido, recorrência e parcelamento | Ledger, Categories, Organizers, Account, UiKit | — | — |
| TrackArea | Início, resumo e lista do mês | MonthlyOverview, Ledger, UiKit | — | — |
| OrganizeArea | Seletor, membros, convites e categorias | Organizers, MonthlyOverview, Categories, UiKit | — | — |
| SplitArea | Aba Divisão | IncomeSplit, UiKit | — | — |
| ProfileArea | Perfil, cartões, privacidade, exportação e exclusão | Account, MonthlyOverview, UiKit | — | — |

## Entity Ownership

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| UserProfile | Account | personId | personId, displayName, email, activatedAt, createdAt | — |
| PolicyAcceptance | Account | acceptanceId | acceptanceId, personId, policyVersion, termsVersion, acceptedAt | — |
| Card | Account | cardId | cardId, personId, name, closingDay, createdAt | — |
| Organizer | Organizers | organizerId | organizerId, name, kind, createdAt | — |
| Membership | Organizers | membershipId | membershipId, organizerId, personId, displayName, role, status, joinedAt, endedAt, lastUsedAt | UserProfile (Account), apagada ao virar ex-membro |
| Invitation | Organizers | invitationId | invitationId, organizerId, invitedEmail, invitedByMembershipId, status, tokenHash, expiresAt, createdAt | — |
| Category | Categories | categoryId | categoryId, organizerId, name, kind, isDefault, sortOrder, archivedAt | Organizer (Organizers) |
| Transaction | Ledger | transactionId | transactionId, organizerId, kind, amount, categoryId, occurredOn, description, authorMembershipId, splitMode, idempotencyKey, recurringSeriesId, installmentPurchaseId, installmentNumber, createdAt | Organizer, Membership (Organizers); Category (Categories) |
| RecurringSeries | Ledger | seriesId | seriesId, organizerId, kind, amount, categoryId, description, splitMode, dayOfMonth, startMonth, endMonth, lastMaterializedMonth, authorMembershipId | Organizer, Membership (Organizers); Category (Categories) |
| InstallmentPurchase | Ledger | purchaseId | purchaseId, organizerId, totalAmount, installmentCount, cardId, purchasedOn, firstInstallmentMonth, categoryId, description, splitMode, authorMembershipId | Card (Account); Organizer, Membership (Organizers); Category (Categories) |
| MonthlyIncome | IncomeSplit | incomeId | incomeId, organizerId, membershipId, month, amount, reportedAt, updatedAt | Membership, Organizer (Organizers) |
| IncomeSharingSettings | IncomeSplit | membershipId | membershipId, organizerId, visibility, legalBasisAcceptedAt | Membership (Organizers) |

Tipos, validações e cardinalidades ficam para o Functional Design.

## External Dependencies

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| Account | Supabase Auth | third-party-api | Email e senha, Google, emails de confirmação e recuperação, sessão |
| Account | PostgreSQL (Supabase, São Paulo) | database | Perfil, aceites e cartões |
| Organizers | PostgreSQL (Supabase, São Paulo) | database | Organizadores, participações e convites |
| Organizers | Serviço de envio de email | third-party-api | Email de convite |
| Categories | PostgreSQL (Supabase, São Paulo) | database | Categorias |
| Ledger | PostgreSQL (Supabase, São Paulo) | database | Lançamentos, séries e compras |
| MonthlyOverview | PostgreSQL (Supabase, São Paulo) | database | Consultas agregadas de leitura |
| IncomeSplit | PostgreSQL (Supabase, São Paulo) | database | Renda e preferências, mais o acesso restrito do cálculo |
| UiKit | shadcn/ui e tokens do Orçabeto | other | Primitivos e tokens de interface |
| UiKit | Ícones lucide | other | Ícones de categoria |

Todos os componentes usam o mesmo banco, mas cada um só lê e escreve as suas próprias tabelas.

## Rationale

| Component | Why it is a separate building block |
|---|---|
| SharedKernel | As regras de dinheiro exato e do mês de Brasília (NFR5, FR7.6) são usadas por quase todos e não podem divergir entre eles; mudam raramente. |
| Account | Dados pessoais e o ciclo de vida da conta, incluindo a exclusão pedida pela LGPD; o dono dos dados é a pessoa, não um organizador. Os cartões ficam aqui porque são da pessoa e somem com ela (Q4). |
| Organizers | É o dono do pertencimento, que decide o acesso a todos os outros dados (FR6.8, NFR3). A participação existe separada da pessoa para que "ex-membro" não reescreva lançamentos (Q7). |
| Categories | Ciclo de vida próprio (padrão na criação, arquivar sem apagar) e muda em ritmo diferente dos lançamentos (Q5). |
| Ledger | Lançamento, série recorrente e compra parcelada mudam juntos ("este e os próximos", "todas as parcelas") e precisam da mesma regra de não duplicar (Q2). |
| MonthlyOverview | Só leitura, sem dados próprios; concentra arredondamento de percentuais e desempenho das consultas sem misturar com as regras de escrita (Q6). |
| IncomeSplit | Guarda o dado mais sensível do produto e tem a regra de privacidade própria; isolá-lo limita quem pode tocar na renda (Q8). |
| UiKit | Os padrões do Orçabeto são reutilizados por todas as telas e não devem conhecer regras de negócio (Q9). |
| Áreas de tela (SignInArea, RecordArea, TrackArea, OrganizeArea, SplitArea, ProfileArea) | Cada área corresponde a uma jornada das histórias e chama só os componentes de que precisa, o que permite construir fatias finas por área (Q9, `team-practices.md` Walking Skeleton). |

### Alternatives Rejected

- **Onde fica a lógica (Q1):** navegador direto no banco com regras em funções do Postgres, e o modelo misto. Rejeitados porque você pediu o mais próximo de DDD, com toda regra separada num domínio testável em TypeScript.
- **Recorrentes e parcelados (Q2):** um bloco "Agendamentos" ou três blocos separados. Rejeitados porque as edições de série e de parcelas mexem nos próprios lançamentos, e separar exigiria transações entre blocos.
- **Ocorrências de recorrentes (Q3):** tarefa agendada diária (exige agendador, limitado no plano gratuito) e ocorrências virtuais (totais, divisão e CSV teriam de recalcular a série em toda leitura).
- **Cartões (Q4):** em Ledger ou num bloco próprio. Rejeitados porque o cartão é da pessoa e vale em qualquer organizador; em Ledger ficaria preso a um organizador, e um bloco só para cartões seria pequeno demais.
- **Categorias (Q5):** dentro de Organizers ou de Ledger. Rejeitados porque misturariam ciclos de vida diferentes.
- **Resumo (Q6):** dentro de Ledger ou na interface. Rejeitados: em Ledger misturaria leitura agregada com regras de escrita; na interface os totais dependeriam do que foi carregado e o arredondamento se espalharia.
- **Autor (Q7):** apontar para a pessoa e reescrever lançamentos ao sair, ou copiar o nome. Rejeitados porque mudariam lançamentos e espalhariam dado pessoal.
- **Renda (Q8):** função no banco, que esconderia a renda até do servidor mas tiraria a regra do domínio, e a interface escondendo o valor, que exporia a renda no navegador.
- **Interface (Q9):** um único bloco de telas, ou uma interface por componente de domínio sem camada comum.
- **Categorias e lançamentos sem ciclo:** a ordem das 5 mais usadas precisa das contagens de uso, que são do Ledger, e o Ledger precisa conferir a categoria. Para não criar um ciclo, o Ledger informa as contagens e a RecordArea as entrega à regra de ordem de Categories.

O registro das decisões, com contexto e consequências, está em `decisions.md`.
