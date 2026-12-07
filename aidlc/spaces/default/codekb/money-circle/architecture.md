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

Texto alternativo: o navegador passa pelo `proxy` (correlação, origem, sessão, aceite) e chega às páginas e Server Actions de `src/app`. As ações chamam handlers, que validam a entrada com zod e chamam a composição de `src/app/_server`. A composição abre a transação da pessoa e monta repositórios e portas de Account, Organizers, Categories, Ledger, IncomeSplit e MonthlyOverview sobre ela. IncomeSplit usa Organizers e o `ensureMonth` do Ledger; Ledger usa Organizers, Categories e o dia de fechamento do cartão do Account; MonthlyOverview lê só Ledger e Categories, nunca IncomeSplit. Account e Organizers publicam eventos; o barramento entrega a Organizers, Categories, Ledger, IncomeSplit e Account. O limitador e as métricas usam o caminho sem pessoa. As páginas desenham com o UiKit e o registro de extensões.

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

### Improvement Opportunities

- Concentrar regras duplicadas em TS e SQL (divisão proporcional, parcelas) ou gerar os testes de equivalência a partir de uma tabela de casos única.
- Reduzir o custo dos dublês em memória (`src/testing/in-memory.ts`) com mais testes de integração contra o Supabase local nas áreas de SQL pesado.
- Separar a composição `servicesFor` por área, para não montar todos os repositórios em cada transação.
- Tratar o `split_mode` como domínio de valores único (tipo, check, zod, UI) antes de acrescentar novos modos.
- Introduzir uma leitura agregada por pessoa (vários organizadores) como porta própria, em vez de a Início depender sempre do "último organizador usado".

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
  L->>L: valida valor, data, descricao, split_mode
  alt parcelado
    L->>DB: insere installment_purchase e chama app.write_installments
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

### 6. Início com saldo e renda pendente

```mermaid
flowchart LR
  A["inicio/page.tsx"] --> B["loadHomeFor"]
  B --> C["getLastUsedOrganizer"]
  C --> D["ensureMonth e lista paginada"]
  C --> E["readMonthSummary saldo do organizador"]
  C --> F["pendingIncomeOf faixa da renda"]
  B --> G["listMyOrganizers para o seletor"]
  G --> H["getMonthBalances saldos no seletor"]
```

Texto alternativo: a Início resolve o último organizador usado e, nele, garante o mês, carrega a primeira página de lançamentos, o saldo do mês (entradas menos gastos dos lançamentos) e a faixa de renda pendente (só em compartilhado com 2 ou mais membros). O seletor lista os organizadores da pessoa e pede os saldos de todos numa consulta agrupada.
