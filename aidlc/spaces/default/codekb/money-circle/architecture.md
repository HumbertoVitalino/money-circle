# Arquitetura

## Architecture Analysis

### System Overview

Aplicação web Next.js 16 (App Router) publicada na Vercel (funções em `gru1`), com banco PostgreSQL 17 e Auth gerenciados pelo Supabase (`sa-east-1`). Todo o código de servidor roda nas funções da Vercel: páginas renderizadas no servidor, Server Actions e alguns route handlers. O navegador nunca fala com o Supabase diretamente; não há variável `NEXT_PUBLIC_*`. O servidor se conecta ao banco pelo pooler em modo transação como o papel de login `app_server`, que não tem privilégio próprio em tabela nenhuma e só pode assumir `authenticated` dentro de uma transação.

### Architectural Style

**Monólito modular em camadas, orientado a domínio**, com evidências:

- Módulos de domínio em `src/<modulo>/` com `domain/` (funções puras), `application/` (casos de uso), `infrastructure/` (repositórios Drizzle sobre a transação da pessoa) e `contracts/` (portas `*-port.v1.ts` versionadas). Um módulo só lê e escreve as próprias tabelas; os outros falam com ele pela porta.
- Comunicação assíncrona lógica por **eventos de domínio em processo** (`src/platform/events/bus.ts`), entregues na **mesma transação** de quem publica, em ordem fixa por canal, com o contrato copiado em AsyncAPI (`catalog.asyncapi.yaml`).
- **Segurança no banco** como fronteira principal: RLS ligada e forçada em toda tabela, privilégios por coluna, e "caminhos restritos" (funções `app.*` SECURITY DEFINER com `search_path` vazio que conferem o chamador por conta própria).
- **Dois caminhos ao banco**, impostos por regra de ESLint: `withPersonTransaction` (com a pessoa) e `withServerCall` (sem pessoa, só funções `private.*` de uma lista fechada).
- **Pontos de extensão de UI** (contrato 8): cada unidade registra abas do organizador, itens do Perfil, seções do formulário e marcas da linha em `src/ui-kit/registrations/uN.ts`.

### Component Relationships

```mermaid
flowchart TD
  Browser["Navegador"] --> Proxy["src/proxy.ts"]
  Proxy --> Pages["Paginas e Server Actions src/app"]
  Pages --> Handlers["Handlers *-handlers.ts"]
  Handlers --> Server["Composicao src/app/_server"]
  Server --> PT["withPersonTransaction"]
  Proxy --> Auth["Supabase Auth"]
  Pages --> Auth
  Server --> Account["Account"]
  Server --> Organizers["Organizers"]
  Server --> Categories["Categories"]
  Server --> Ledger["Ledger"]
  Server --> IncomeSplit["IncomeSplit"]
  Server --> Overview["MonthlyOverview"]
  Server --> PB["PersonalBalance"]
  Server --> PI["PersonalIncome"]
  PB -->|LedgerPortV2 e IncomeSplit| Ledger
  PB --> PI
  IncomeSplit -->|OrganizersPortV1| Organizers
  IncomeSplit -->|LedgerPortV1.ensureMonth| Ledger
  Ledger -->|OrganizersPortV1| Organizers
  Ledger -->|CategoriesPortV1| Categories
  Ledger -->|AccountPortV1 cartao| Account
  Overview -->|LedgerPortV1| Ledger
  Overview -->|CategoriesPortV1| Categories
  Categories -->|OrganizersPortV1| Organizers
  Account --> Bus["Barramento de eventos"]
  Organizers --> Bus
  Bus --> Organizers
  Bus --> Categories
  Bus --> Ledger
  Bus --> IncomeSplit
  Bus --> Account
  PT --> DB["PostgreSQL app e private"]
  Limiter["Limitador e metricas"] --> SC["withServerCall"]
  SC --> DB
  Pages --> UiKit["UiKit e registro de extensoes"]
```

Texto alternativo: o navegador passa pelo `proxy` (correlação, origem, sessão, aceite) e chega às páginas e Server Actions de `src/app`. As ações chamam handlers, que validam a entrada com zod e chamam a composição de `src/app/_server`. A composição abre a transação da pessoa e monta repositórios e portas de Account, Organizers, Categories, Ledger, IncomeSplit e MonthlyOverview sobre ela. IncomeSplit usa Organizers e o `ensureMonth` do Ledger; Ledger usa Organizers, Categories e o dia de fechamento do cartão do Account; MonthlyOverview lê só Ledger e Categories, nunca IncomeSplit. Account e Organizers publicam eventos; o barramento entrega a Organizers, Categories, Ledger, IncomeSplit e Account. O limitador e as métricas usam o caminho sem pessoa. As páginas desenham com o UiKit e o registro de extensões. Desde a intenção 261206 (U1 a U4), a composição também monta PersonalIncome (fontes de renda da pessoa) e PersonalBalance (patrimônio inicial e saldo do mês da pessoa), que lê os gastos e as cotas pelo `LedgerPortV2` e pela porta do IncomeSplit e as rendas pela porta do PersonalIncome; os contratos V2 (`LedgerPortV2`, `MonthlyOverviewPortV2`) substituíram os V1 nas leituras de organizador.

### Data Flow

1. **Requisição**: o `proxy` gera o id de correlação, recusa escrita de outra origem (403), valida e renova a sessão, aplica a inatividade de 30 dias pelo cookie assinado `session_meta` e manda para "Antes de começar" quem não aceitou as versões atuais dos textos legais.
2. **Ação**: a Server Action monta `requestMeta`, cookies e identidade (`getIdentity` valida o token do Supabase e exige `session_id`); o handler confere a origem, valida com zod e chama o caso de uso dentro de `observe` (log sem dados pessoais e métrica depois da resposta).
3. **Transação da pessoa**: `withPersonTransaction` abre `BEGIN`, aplica `role = authenticated` e os `request.jwt.claims` (sub, session_id) só na transação e confere a sessão viva em `auth.sessions` no mesmo comando (`private.assert_live_session`). Toda leitura e escrita passa pela RLS com `auth.uid()`.
4. **Regras**: o domínio decide em funções puras; o que precisa ser atômico ou ler dados de outros membros vai para funções SQL restritas (`app.ensure_series_month`, `app.write_installments`, `app.month_split`, `app.freeze_split_on_exit`, `app.end_membership`, `app.delete_my_account` e outras).
5. **Eventos**: o publicador chama `eventBus.publish(tx, evento)`; os assinantes rodam em sequência na mesma transação; qualquer falha desfaz tudo.
6. **Resposta**: `Result` (`ok` ou `NOT_FOUND`/`FORBIDDEN`/`VALIDATION`/`CONFLICT`) vira `ActionResult` com mensagem em pt-BR; a sessão revogada vira `SESSION_ENDED` e limpa os cookies.

### Key Design Decisions

- **Centavos inteiros** em `integer` (lançamento, renda) e `bigint` (somas do mês congelado); proporções em centésimos de ponto percentual (6000 = 60,0%); resto distribuído centavo a centavo da maior renda para a menor, empate pelo `reported_at` mais antigo.
- **Isolamento por RLS em três chaves**: por organizador (`app.is_active_member(organizer_id)`), por pessoa (`person_id = auth.uid()`: `user_profile`, `card`, `policy_acceptance`) e por vínculo próprio ativo (`monthly_income`, `income_sharing_settings`).
- **Renda nunca exposta** (ADR-005): a RLS só deixa a pessoa ler a própria renda; `app.month_split` é o único leitor das rendas do organizador e só devolve o valor de quem escolheu `amount`.
- **Ocorrências e parcelas escritas pelo banco**, copiando o autor da série ou da compra, nunca um autor enviado pelo cliente; chaves únicas por (série, mês) e (compra, número) garantem idempotência.
- **Idempotência do registro** por `(author_membership_id, idempotency_key)` com `INSERT … ON CONFLICT DO NOTHING` e comparação do que a chave já escreveu.
- **Meses como texto `YYYY-MM`** no fuso de São Paulo.
- **Vínculo encerrado sem dados pessoais**: `end_membership` zera `person_id`, `display_name` e `last_used_at`; a renda do vínculo é apagada depois do congelamento.
- **Exclusão de conta tudo ou nada** numa única transação, com `AccountDeleted` encadeando `OrganizerDeleted` e `MembershipEnded` e marcando `app.account_deleting` para liberar os caminhos de limpeza.
- **Publicação só pelo GitHub Actions** (`deliver.yml`): migração antes do deploy, deploy por CLI com `--environment` explícito, conferência depois.
- **Tema por tokens semânticos**: `src/ui-kit/tokens.css` define as variáveis (`--primary`, `--accent`, `--chart-1..5` e outras) para o claro (`:root`), para o escuro do aparelho (`@media (prefers-color-scheme: dark) :root:not(.light)`) e para o escuro escolhido (`:root.dark`); `src/app/globals.css` as expõe ao Tailwind (`@theme inline`) e define a variante `dark`. O tema escolhido ("Claro", "Escuro", "Automático") vive só no cookie `theme`, lido no servidor por `src/app/layout.tsx`, que põe `.light` ou `.dark` em `<html>` antes da primeira pintura (BR21.15). Os componentes usam as classes semânticas; poucas exceções usam as cores de marca diretamente (ver `technology-stack.md`).
- **Diálogos e folhas pelo Radix** (`Dialog`, `AlertDialog`): no celular, folha inferior fixa (`fixed inset-x-0 bottom-0`), a partir de `md` centralizada; confirmações sempre centralizadas. Diálogo empilhado sobe o `z-index` (40/50, 60/70, 80/90).
- **Meses navegáveis até o atual**: toda tela com `?mes=YYYY-MM` trata mês futuro como inválido ou como o mês atual (BR19.6, BR5.6, BR1.3); a data digitada de um lançamento vai até 12 meses à frente (BR14.2) e as parcelas podem cair até 24 meses à frente. Ver Interação 8.

### Improvement Opportunities

- Concentrar regras duplicadas em TS e SQL (divisão proporcional, parcelas) ou gerar os testes de equivalência a partir de uma tabela de casos única.
- Reduzir o custo dos dublês em memória (`src/testing/in-memory.ts`) com mais testes de integração contra o Supabase local nas áreas de SQL pesado.
- Separar a composição `servicesFor` por área, para não montar todos os repositórios em cada transação.
- Tratar o `split_mode` como domínio de valores único (tipo, check, zod, UI) antes de acrescentar novos modos.
- Introduzir uma leitura agregada por pessoa (vários organizadores) como porta própria, em vez de a Início depender sempre do "último organizador usado" (feito em parte pela U4 de 261206: o Painel e o `PersonalBalancePortV1`).
- Concentrar a regra "até que mês se navega" numa política única (hoje são sete funções e o `MonthNav`, ver Interação 8), recebendo o limite superior como dado em vez de fixar o mês atual.
- Extrair uma folha inferior comum (`Sheet`) para os nove diálogos com campos, com o tratamento do teclado virtual num lugar só (ver Interação 7).

## Interaction Diagrams

### 1. Registrar um lançamento (registro rápido)

```mermaid
sequenceDiagram
  participant UI as HomeScreen e QuickAdd
  participant SA as recordTransactionAction
  participant H as handleRecordTransaction
  participant UC as recordTransactionFor
  participant PT as withPersonTransaction
  participant L as recordTransaction Ledger
  participant O as OrganizersPort
  participant C as CategoriesPort
  participant DB as PostgreSQL com RLS
  UI->>SA: valor, categoria, chave de idempotencia, opcoes
  SA->>H: entrada e identidade
  H->>H: confere origem e valida com zod
  H->>UC: observe ledger.record
  UC->>PT: abre transacao da pessoa
  PT->>DB: set_config role e claims, assert_live_session
  UC->>L: recordTransaction
  L->>O: requireActiveMembership
  O->>DB: le membership ativa
  L->>C: validateForTransaction
  L->>L: valida gasto, valor, data ate 12 meses, descricao, ownership
  alt parcelado
    Note over UI,L: amountCents e o TOTAL da compra
    L->>DB: insere installment_purchase com total_amount_cents e chama app.write_installments
  else recorrente
    L->>DB: insere recurring_series e a primeira ocorrencia
  else simples
    L->>DB: INSERT transaction ON CONFLICT DO NOTHING
  end
  L->>O: setLastUsedOrganizer
  PT->>DB: COMMIT
  UC-->>UI: item da lista e toast com Desfazer
```

Texto alternativo: a tela envia a entrada à Server Action; o handler confere a origem e valida; o caso de uso abre a transação da pessoa (papel, claims e sessão viva num comando). O Ledger exige vínculo ativo, valida a categoria pela porta de Categories e as regras do lançamento, e escreve: compra parcelada (o banco escreve as parcelas), série recorrente (com a primeira ocorrência) ou lançamento simples idempotente. Marca o organizador como último usado e confirma a transação; a tela mostra o item e o toast com "Desfazer".

Detalhes verificados em 2026-12-09 (intenção 261209): o registro rápido só aceita gasto (U1 de 261206) e envia `ownership` apenas quando não é "Dividida" (U3). Na compra parcelada, o único valor digitado é o **total** (`AmountField` do `QuickAdd`, enviado como `amountCents`); `validateInstallments` exige 2 a 24 parcelas, total até `MAX_TRANSACTION_CENTS` e total ≥ número de parcelas; `firstInstallmentMonth` decide o mês da primeira parcela pelo dia de fechamento; o banco divide o total com a mesma regra de `splitCents` (parcelas iguais e a diferença na última). A prévia "N parcelas de R$ X, de mmm/aaaa a mmm/aaaa" (`installmentPreview`) é calculada no navegador a partir do total. A edição de uma parcela (`EditScreen.tsx`) abre a compra inteira e também edita o total.

### 2. Abrir a Divisão de um mês

```mermaid
sequenceDiagram
  participant P as divisao/page.tsx
  participant UC as loadSplitPage
  participant PT as withPersonTransaction
  participant S as loadSplitMonth IncomeSplit
  participant O as OrganizersPort
  participant LG as LedgerPort
  participant DB as PostgreSQL
  P->>UC: identidade e mes
  UC->>PT: transacao da pessoa
  UC->>O: getLastUsedOrganizer e listMyOrganizers
  UC->>S: loadSplitMonth
  S->>O: requireActiveMembership e listActiveMembers
  Note over S: so organizador compartilhado com 2 ou mais membros
  S->>LG: ensureMonth
  LG->>DB: app.ensure_series_month
  S->>DB: le a propria renda do mes e do anterior via RLS
  S->>DB: le a propria preferencia via RLS
  S->>DB: app.month_split
  DB-->>S: status, total dividido, membros com proporcao e cota
  S->>O: getMembershipLabels para ex-membros
  S-->>P: SplitView sem renda escondida
```

Texto alternativo: a página carrega o organizador atual e a lista; o IncomeSplit exige vínculo ativo num organizador compartilhado com dois ou mais membros, garante o mês (o banco escreve ocorrências pendentes), lê a renda própria do mês e do mês anterior (para sugerir) e a preferência própria, e chama `app.month_split`, que devolve o estado, o total dos gastos divididos e, por membro, se informou, a proporção, a cota e a renda só de quem escolheu mostrar. Os nomes de ex-membros vêm de `getMembershipLabels`.

### 3. Informar a renda do mês

Histórico: este fluxo (renda por vínculo pelo `IncomeDialog`) foi substituído pela renda da pessoa em Perfil > Rendimentos (U1 e U2 de 261206; `IncomeDialog` e `saveIncomeAction` não existem mais). O fluxo novo não foi varrido a fundo nesta execução.

```mermaid
sequenceDiagram
  participant D as IncomeDialog
  participant SA as saveIncomeAction
  participant M as saveIncome IncomeSplit
  participant DB as PostgreSQL
  D->>SA: organizador, mes, centavos, visibilidade, consentimento
  SA->>M: dentro da transacao da pessoa
  M->>M: requireSplit, valida valor e mes nao futuro
  M->>DB: split_snapshot do mes existe
  alt mes congelado
    M-->>D: VALIDATION income.frozen
  else aberto
    M->>DB: le income_sharing_settings do proprio vinculo
    alt primeira renda sem consentimento marcado
      M-->>D: VALIDATION income.consentRequired
    else
      M->>DB: cria ou atualiza income_sharing_settings
      M->>DB: upsert monthly_income por membership e mes
      Note over DB: gatilho recusa mes congelado
    end
  end
  SA-->>D: ok e revalida /divisao e /inicio
```

Texto alternativo: o diálogo envia a renda; o caso de uso exige a divisão disponível, valida valor e mês (nunca futuro), recusa mês congelado, exige o consentimento na primeira renda (criando a preferência) ou ajusta a visibilidade, e faz o upsert em `monthly_income` por vínculo e mês. Um gatilho no banco também recusa escrever em mês congelado. Em sucesso, a Divisão e a Início são revalidadas.

### 4. Sair de um organizador compartilhado (congelamento)

```mermaid
sequenceDiagram
  participant UI as MembersScreen
  participant A as leaveOrganizerAction
  participant OR as leaveOrganizer Organizers
  participant DB as PostgreSQL
  participant B as Barramento
  participant IS as onMembershipEnded IncomeSplit
  UI->>A: organizador
  A->>OR: transacao da pessoa
  OR->>DB: app.end_membership com reason left
  Note over DB: status ended, person_id e nome zerados
  OR->>B: publica MembershipEnded
  B->>IS: assinante IncomeSplit U6
  IS->>DB: app.freeze_split_on_exit
  DB->>DB: trava rendas, congela meses fechados em split_snapshot e shares
  DB->>DB: apaga monthly_income e income_sharing_settings do vinculo
  OR->>OR: volta ao Pessoal como ultimo usado
  A-->>UI: redireciona
```

Texto alternativo: a saída chama `app.end_membership`, que encerra o vínculo e zera a pessoa e o nome; em seguida `MembershipEnded` é publicado e o IncomeSplit chama `app.freeze_split_on_exit`, que aceita só vínculo encerrado nesta mesma transação, trava as rendas do organizador, congela os meses em que todos informaram renda (snapshot e cotas, sem valor de renda) e só então apaga a renda e a preferência do vínculo. A pessoa volta para o Pessoal.

### 5. Excluir a conta

```mermaid
sequenceDiagram
  participant UI as Perfil DeleteAccountItem
  participant DA as deleteAccount Account
  participant DB as PostgreSQL
  participant B as Barramento
  participant OG as Organizers U3
  participant LC as Cartoes Ledger U4
  participant CT as Categories U2
  participant LE as Ledger U4
  participant IS as IncomeSplit U6
  UI->>DA: confirmacao EXCLUIR
  DA->>DB: app.lock_my_account
  DA->>B: AccountDeleted
  B->>OG: onAccountDeleted marca app.account_deleting
  loop cada vinculo ativo
    alt unico participante
      OG->>B: OrganizerDeleted
      B->>CT: apaga categorias
      B->>LE: apaga lancamentos, series e compras
      B->>IS: apaga rendas, preferencias e congelados
      OG->>DB: app.delete_sole_organizer_on_account_deletion
    else ha outros membros
      OG->>DB: transfer_ownership_on_exit se dono
      OG->>DB: app.end_membership account-deleted
      OG->>B: MembershipEnded
      B->>IS: app.freeze_split_on_exit
    end
  end
  OG->>DB: app.delete_my_pending_invitations
  B->>LC: app.delete_my_cards_on_account_deletion
  DA->>DB: app.delete_my_account
  Note over DB: aceites, perfil, registro de exclusao e auth.users
```

Texto alternativo: depois da confirmação, a conta é travada; `AccountDeleted` faz o Organizers marcar a exclusão e, para cada vínculo ativo, ou apagar o organizador em que a pessoa é a única participante (publicando `OrganizerDeleted`, que limpa categorias, lançamentos e dados de renda nessa ordem), ou passar a posse e encerrar o vínculo (publicando `MembershipEnded`, que congela a divisão). Depois os convites pendentes e os cartões são apagados, e `app.delete_my_account` remove aceites, perfil e a pessoa do Auth, deixando só o identificador no registro de exclusões por 35 dias.

### 6. Início de um organizador com o topo do mês

```mermaid
flowchart LR
  A["inicio/page.tsx"] --> B["loadHomeFor com resolveMonth"]
  B --> C["getLastUsedOrganizer"]
  C --> D["ensureMonth e lista paginada de gastos"]
  C --> E["readMonthSummary"]
  B --> G["listMyOrganizers e cartoes"]
  A --> T["loadOrganizerTopFor"]
  T --> K["computeMonthFor Minha parte so em compartilhado"]
  T --> M["MonthlyOverviewPortV2 Saidas do mes"]
  A --> H["HomeScreen com MonthNav, BalanceCard, lista e QuickAdd"]
```

Texto alternativo: a Início (atualizada pela U4 de 261206; quem entra cai primeiro no Painel) resolve o mês do endereço com `resolveMonth`, abre a transação da pessoa, resolve o último organizador usado e, nele, garante o mês, lê a primeira página de gastos, o resumo do mês, as categorias, os cartões e as pessoas de "De quem é". Depois, em transação própria, `loadOrganizerTopFor` lê "Saídas do mês" (fora pendentes e recusados) e, em organizador compartilhado, "Minha parte" pelo cálculo do saldo da pessoa; uma falha no topo deixa só o resumo da Início. A tela desenha o `MonthNav`, o `BalanceCard`, a lista e o botão (+) do `QuickAdd`. A faixa de renda pendente saiu com a renda por vínculo.

### 7. Folha inferior com campo de texto no celular (intenção 261209)

```mermaid
sequenceDiagram
  participant P as Pessoa no celular
  participant B as Botao que abre
  participant R as Radix Dialog
  participant S as Dialog.Content folha
  participant K as Teclado virtual
  P->>B: toca no botao
  B->>R: open true
  R->>S: Portal, Overlay fixed inset-0 e trava a rolagem da pagina
  Note over S: fixed inset-x-0 bottom-0, max-h-100dvh, overflow-y-auto
  P->>S: toca no campo de valor ou texto
  S->>K: foco abre o teclado
  Note over K,S: o teclado cobre a viewport de layout, dvh nao encolhe e a base da folha fica atras dele
  Note over S: nenhum codigo reage a visualViewport ou interactiveWidget
```

Texto alternativo: o botão abre o `Dialog` do Radix, que põe o conteúdo num portal com o fundo escurecido e trava a rolagem da página. A folha fica presa à base da tela (`fixed inset-x-0 bottom-0`), com altura máxima de `100dvh` e rolagem interna (no `QuickAdd`, `IncomeSourceForm`, `OneOffIncomeForm` e `StartingWealthForm`), de `90dvh` com rodapé fixo (`MonthIncomeDialog`) ou sem limite e sem rolagem (`CardDialog`, `InviteDialog`, `CategoryDialog`, folha de criação do `OrganizerSwitcher`). Ao focar um campo, o teclado abre. Hipótese a confirmar em aparelho: no Chrome do Android (padrão `interactive-widget=resizes-visual`) e no Safari do iOS o teclado cobre a viewport de layout sem mudá-la; `dvh` não desconta o teclado, então a base da folha, onde ficam o botão principal e às vezes o campo focado, fica atrás do teclado. `src/app/layout.tsx` não define `interactiveWidget` no `viewport` e nada em `src/` usa `visualViewport`, `env(keyboard-inset-*)` ou `scrollIntoView`. Os diálogos centralizados (`ConfirmDialog`, usado com campo pelo `DeleteAccountDialog`) usam `top-1/2 -translate-y-1/2` sem limite de altura.

### 8. Navegação de mês e seus limites (intenção 261209)

```mermaid
flowchart TD
  U["?mes=YYYY-MM no endereco"] --> RM["resolveMonth: futuro vira mes atual"]
  RM --> IN["/inicio loadHomeFor"]
  RM --> RS["/resumo loadSummaryFor e monthOverviewAction"]
  RM --> DV["/divisao loadSplitFor"]
  DV --> LS["loadSplitMonth recusa futuro income.futureMonth"]
  U --> PM["panelMonthOf: futuro vira mes atual"]
  PM --> PA["/painel e /painel/gastos"]
  PA --> CP["checkPanelMonth e checkBalanceMonth: futuro e month.invalid"]
  U --> EM["entriesMonthOf: de 2000-01 ao mes atual"]
  EM --> RE["/perfil/rendimentos"]
  NAV["MonthNav: seta proximo desativada quando month igual ou depois de currentMonth"] --> IN
  NAV --> RS
  NAV --> DV
  NAV --> PA
  NAV --> RE
  IN --> EN["ensureMonth grava ocorrencias de series ate o mes pedido, no maximo 12 meses a frente"]
  LR["getTransactionMonthRange: primeiro e ultimo mes com lancamento"] -.-> NAV
```

Texto alternativo: o mês vem do endereço (`?mes=YYYY-MM`). Início, Resumo e Divisão passam por `resolveMonth` (`src/monthly-overview/domain/month-window.ts`), que troca mês ausente, malformado ou futuro pelo mês atual de São Paulo; a Divisão ainda recusa mês futuro no caso de uso (`income.futureMonth`). O Painel e "Gastos do mês" usam `panelMonthOf`, e o cálculo do saldo da pessoa recusa mês futuro (`checkPanelMonth`, `checkBalanceMonth`, `month.invalid`). Rendimentos usa `entriesMonthOf` (de 2000-01 ao mês atual) e um `goTo` que repete o limite. Todas essas telas usam o mesmo `MonthNav` (`src/ui-kit/MonthNav/MonthNav.tsx`), que desativa "Próximo mês" a partir de `currentMonth`; `nextMonth` de `month-window.ts` existe mas só os testes a usam. Abrir um mês na Início garante o mês (`ensureMonth`), e `app.ensure_series_month` grava as ocorrências das séries recorrentes até ele, desde que não passe de 12 meses à frente. Já existe a leitura que daria o novo limite: `LedgerPortV2.getTransactionMonthRange(organizerIds)` devolve o primeiro e o último mês com lançamento (parcelas futuras incluídas); a linha pontilhada indica que ela ainda não alimenta o `MonthNav`. Riscos desse desenho em `code-quality-assessment.md`.
