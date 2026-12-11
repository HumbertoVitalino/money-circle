# Plano de código — U1 (fatia fina: renda do perfil na Divisão)

## Summary

- Builds: fontes de rendimento no Perfil, a Divisão lendo a renda do perfil, organizadores só com gastos e a migração única que troca a renda por vínculo
- Touches: `supabase/migrations/` (uma migração nova), `src/personal-income/` (novo), `src/income-split/`, `src/ledger/`, `src/categories/`, `src/organizers/`, `src/platform/`, `src/ui-kit/`, `src/app/(app)/`, `src/testing/in-memory.ts`, `tests/integration/u1-income/`, `e2e/u1-income/`, `e2e/homologacao/entrega.spec.ts`, `docs/operacao/`
- Tests: cerca de 60 de unidade e componente, 45 de integração contra o Supabase local, 6 ponta a ponta com o axe e 2 de equivalência TypeScript/SQL

**Entradas:**
- desenho funcional de U1 (`functional-spec.md`, `entities.md`, `rules.md`);
- requisitos e desenho não funcionais de U1, incluindo os pontos que as revisões deixaram para este plano (diários `nfr-design/memory.md` e `infrastructure-design/memory.md`);
- `infrastructure-specification.md` e `cicd-pipeline.md` de U1;
- `contract-summary` (contratos 1, 2, 10, 11 e 16) e `unit-of-work.md` (U1);
- o Testing Contract do time: test-after, estratégia Standard, piso de 80% de linhas.

**Branch:** `feature/slice-1-core`, criada de `develop`. A fatia fina entra em `develop` num PR próprio (`team.md`).

**Rastreabilidade das histórias:** US1.1 (fontes), US1.2 (Divisão com a renda do perfil), US1.5 (só gastos e a migração), US7.1 e US7.2 (a parte de U1 em privacidade e exclusão de conta).

## Passos

### Base

- [x] **Step 1. Estrutura do módulo novo.** Criar `src/personal-income/` com `domain/`, `application/`, `infrastructure/` e `contracts/`, no esqueleto do time. Acrescentar o módulo à regra do ESLint que limita o acesso ao banco (`eslint.config.mjs`), como os outros módulos. (US1.1; ADR-016)
- [x] **Step 2. Conferir o executor de testes.** Rodar o comando de U1 de `unit-test-instructions.md` antes do primeiro teste (Vitest, `vitest.config.ts` com o piso de 80% sem mudança, e Playwright). Nenhuma mudança de configuração de teste é esperada; se faltar a inclusão das pastas novas, ajustar só os padrões de arquivo, nunca o piso.

### Banco (camada de dados)

- [x] **Step 3. Migração única `supabase/migrations/<timestamp>_u1_income_profile.sql`.** Numa transação, na ordem de BR4.3:
  1. apagar as ocorrências e as séries recorrentes de entrada (`app.recurring_series` com `kind = 'income'` e os lançamentos ligados), os lançamentos de entrada (`app.transaction` com `kind = 'income'`) e as categorias de entrada (`app.category` com `kind = 'income'`) (BR4.3, AC1.5.3);
  2. apagar todas as linhas de `app.income_sharing_settings` (Q4 do desenho funcional);
  3. trocar os checks de `kind` de `app.transaction`, `app.recurring_series` e `app.category` para só `expense` (BR4.1, AC1.5.2, NFR2.6);
  4. criar `app.income_source`: `id uuid` (chave), `person_id uuid not null` (referência ao perfil, sem cascata), `name text` (1 a 60, sem espaços nas pontas), `start_month date` (primeiro dia do mês, de 2000-01 até o mês atual na escrita), `end_month date null` (maior ou igual a `start_month`), `created_at timestamptz default now()`; índice `income_source_person_idx (person_id)` (entities.md IncomeSource; BR1.1, BR1.3, BR1.7; NFR1.6);
  5. criar `app.income_source_amount`: `source_id uuid` (referência à fonte, com cascata na exclusão), `from_month date`, `amount_cents bigint` com `check (amount_cents between 1 and 999999999)`; chave `(source_id, from_month)` (entities.md IncomeSourceAmount; BR1.2, BR1.5, BR1.6; NFR3.1, NFR1.6);
  6. RLS ligada e forçada nas duas tabelas, com políticas de `select`, `insert`, `update` e `delete` só para `authenticated` e `person_id = (select auth.uid())`; na tabela de valores, por `exists` na fonte da pessoa (BR5.1, NFR2.1);
  7. criar `app.person_month_incomes(p_people uuid[], p_from date, p_to date)` interna: `security definer`, `search_path = ''`, `revoke all` de `public`, `anon`, `authenticated` e `service_role` (Q2 do desenho não funcional, NFR2.2);
  8. trocar os corpos, com as mesmas assinaturas:
     - `app.month_split`: renda do perfil, motivos `no-income` e `no-consent`, ordem dos estados, cotas com o desempate novo, valor só do total para quem escolheu "o valor" (BR2.1 a BR2.5, NFR7.1, NFR7.6);
     - `app.freeze_split_on_exit`: os três casos e as quatro recusas 42501 mais o 22023, meses candidatos desde a criação do organizador e só com total dividido, travas e leitura única das rendas, sem apagar renda (BR2.7, BR2.8, NFR2.3, NFR1.8);
     - `app.delete_organizer_income_split`: só cotas, meses congelados e consentimentos (BR4.3);
     - `app.end_membership`: grava a marca `app.membership_end.<id do vínculo sem hífens>` antes de limpar a pessoa (BR5.6, contrato 16);
  9. tirar o gatilho `monthly_income_frozen_month` e a função `app.refuse_income_in_frozen_month`;
  10. apagar `app.monthly_income`.

  **Travas** (revisão do desenho não funcional): a trava por pessoa é `select ... from app.user_profile ... for no key update`, nunca `for update`, porque as chaves de vínculo, cartão e organizador tomam `for key share` no perfil. A ordem única é: `auth.users` (como `app.lock_my_account` já faz na exclusão de conta), depois o vínculo, depois os perfis em ordem crescente de id. Uma escrita de fonte sem a linha do perfil (exclusão de conta em curso) falha com um erro claro (`42501`) em vez de gravar.
- [x] **Step 4. Esquema Drizzle e tipos.** Em `src/platform/db/schema.ts`, acrescentar `incomeSource` e `incomeSourceAmount` com os mesmos nomes, checks e índices do Step 3; tirar `monthlyIncome`; trocar os enums de `kind` de `transaction`, `recurringSeries` e `category` para só `expense`. Gerar e conferir o snapshot de `supabase/migrations/meta` se o projeto o usar (revisão do desenho funcional).
- [x] **Step 5. Testes do banco (depois do Step 3 e 4).** Em `tests/integration/u1-income/`:
  - `rls.test.ts`: as quatro operações nas duas tabelas como a própria pessoa, como outro membro e como não membro; catálogo `relrowsecurity` e `relforcerowsecurity` de toda tabela de `app`; nenhuma função cita `monthly_income` em `pg_proc` (NFR2.1, NFR2.5, AC7.1.1);
  - `privileges.test.ts`: `has_function_privilege` mostra que nenhum papel executa `app.person_month_incomes`, e que `authenticated` executa só as duas funções restritas (NFR2.2);
  - `month-split.test.ts`: estados calculada, esperando (com os motivos), sem divisão e congelada; visibilidade "proporção" sem valor e "o valor" só com o total; renda de quem não consentiu nunca somada; desempate de centavos com o mesmo horário de consentimento (BR2.1 a BR2.5, AC1.2.1 a AC1.2.6, NFR7.1, NFR7.6);
  - `freeze.test.ts`: caso válido para cada um dos quatro motivos; recusas (a) a (d) com 42501 e motivo inválido com 22023; repetição na mesma transação e em outra devolvendo 0; fonte iniciada em 2000-01 num organizador de 3 meses congelando no máximo 3 meses; dois vínculos encerrados na mesma exclusão de conta, cada um com a sua marca; a marca de um vínculo não serve para outro; a marca some numa transação nova (BR2.7, BR5.6, NFR2.3, NFR2.4, NFR1.8, R-06 dos contratos);
  - `concurrency.test.ts`: fonte criada durante um congelamento (as cotas batem com um dos dois estados); duas criações simultâneas na 20ª fonte; congelamento ao mesmo tempo que um aceite de convite e que uma criação de cartão, sem impasse (BR1.4, BR2.8, NFR1.9, NFR3.5);
  - `migration.test.ts`: aplicar a migração sobre dados de demonstração gerados pelas migrações anteriores (rendas, entradas, séries de entrada, consentimentos, gastos e meses congelados) e conferir o que some e o que fica; aplicar do zero; excluir um organizador compartilhado depois da migração; banco e caso de uso recusam entrada (BR4.3, BR4.4, AC1.5.2 a AC1.5.4, NFR10.1).
  Rodar o comando de integração de U1.

### Acesso a dados

- [x] **Step 6. Repositório de fontes.** `src/personal-income/infrastructure/income-source-repository.ts`: listar as fontes da pessoa com o valor em vigor, criar (fonte e primeira linha de valor), mudar (`insert ... on conflict (source_id, from_month) do update`), encerrar, excluir e a soma do mês. Toda escrita toma a trava do perfil antes. Só pela transação da pessoa (`src/platform/db/person-transaction.ts`). (BR1.4 a BR1.9; NFR3.6)
- [x] **Step 7. Repositórios do IncomeSplit.** Em `src/income-split/infrastructure/`: tirar `income-repository.ts`; `sharing-settings-repository.ts` ganha "dar o consentimento" (cria com "proporção" e o horário do servidor); `split-repository.ts` continua chamando `app.month_split` com o formato novo. (BR3.1 a BR3.3)
- [x] **Step 8. Ledger e Categories só com gastos.** `transaction-repository.ts`, `recurring-series-repository.ts`, `installment-purchase-repository.ts` e `category-repository.ts` deixam de ler e gravar `income`; os organizadores novos não recebem categorias de entrada (`default-categories.ts`). (BR4.1, BR4.2)
- [x] **Step 9. Testes dos repositórios (depois dos Steps 6 a 8).** `tests/integration/u1-income/repositories.test.ts`: cada operação do repositório de fontes, a mudança no mesmo mês substituindo a linha, a soma do mês com duas fontes e com fonte encerrada, a escrita sem perfil falhando; o consentimento novo; os repositórios do Ledger sem entradas. Rodar.

### Regras de negócio

- [x] **Step 10. Domínio de PersonalIncome.** `src/personal-income/domain/`: validação de nome, valor e mês de início; valor em vigor num mês; renda do mês; limite de 20; encerrar (mês maior que o início, fim no mês anterior). Funções puras que devolvem `Result`. (BR1.1 a BR1.9)
- [x] **Step 11. Domínio do IncomeSplit.** `src/income-split/domain/`: o estado da Divisão com os motivos novos e a ordem de BR2.3; o texto novo do consentimento (BR3.1, texto exato); cotas em `src/shared-kernel/split-proportionally.ts` com o desempate novo (consentimento mais antigo, depois `membershipId`). Tirar `MAX_INCOME_CENTS`, `validateIncomeMonth` e os textos da renda por vínculo de `income.ts`. (BR2.2 a BR2.4, BR3.1)
- [x] **Step 12. Domínio do Ledger.** `transaction-rules.ts`, `recurring-rules.ts` e `installment-rules.ts` recusam `income` com VALIDATION. (BR4.2, AC1.5.2)
- [x] **Step 13. Testes do domínio (depois dos Steps 10 a 12).** Unidade com Vitest:
  - `src/personal-income/domain/*.test.ts`: limites de nome, valor (0, 1, 999.999.999, 1.000.000.000) e mês; valor em vigor com várias mudanças; linha depois do fim não conta; encerrar e encerrar de novo; limite de 20 (BR1.1 a BR1.9, AC1.1.1 a AC1.1.5);
  - `month-split.test.ts` e `split-proportionally.test.ts`: estados, motivos, cotas com sobra de vários centavos, empate de renda e empate de horário, com cenários aleatórios de semente fixa (NFR3.2);
  - `transaction-rules.test.ts`: entrada recusada.
  Rodar.

### Casos de uso e portas

- [x] **Step 14. Porta e casos de uso de PersonalIncome.** `src/personal-income/contracts/personal-income-port.v1.ts` com `listMySources`, `createSource`, `changeSourceDefault`, `endSource`, `deleteSource`, `getMonthIncome` e `getMonthlyIncomeTotals` (contrato 1, parte de U1; `deleteSource` vem de Q2 do desenho funcional). `src/personal-income/application/`: os casos de uso com dependências injetadas e a reação a `AccountDeleted` (apaga as fontes da pessoa). (US1.1; BR5.4)
- [x] **Step 15. `LedgerPortV2`.** `src/ledger/contracts/ledger-port.v2.ts`, sem entradas, ao lado da V1; os consumidores (`income-split/application/deps.ts`, `monthly-overview/application/*`, `organizers/application/scope.ts`, `app/_server/quick-record-categories.ts`, `categories/contracts/categories-port.v1.ts`) passam para a V2. A V1 fica até não ter consumidor e então sai neste mesmo passo. (contrato 2)
- [x] **Step 16. Casos de uso do IncomeSplit.** `manage-income.ts` vira "dar o consentimento", "escolher a visibilidade" e "retirar o consentimento"; `read-split.ts` lê o formato novo; `on-membership-ended.ts` mantém a chamada ao congelamento; `on-organizer-deleted.ts` sem renda. (BR2.7, BR3.1 a BR3.3)
- [x] **Step 17. Ordem de `AccountDeleted`.** Em `src/platform/events/registry.ts`, inscrever a reação de PersonalIncome depois da de Organizers. (BR5.4, ADR-018, NFR3.4)
- [x] **Step 18. Registrador.** Em `src/platform/log/logger.ts`, acrescentar `income_source` aos prefixos de `ROUTE` e atualizar o comentário acima; usar os códigos `income_source.create`, `income_source.change`, `income_source.end`, `income_source.delete` e `split.consent`; tirar `income.save`. (NFR7.3)
- [x] **Step 19. Dublês em memória.** `src/testing/in-memory.ts`: fontes, valores, a soma do mês, a trava por pessoa (fila simples), a marca do `end_membership`, o congelamento pela renda do perfil e os três casos; tirar a renda por vínculo e as entradas. (NFR8.2, R-07 dos contratos)
- [x] **Step 20. Testes dos casos de uso e da plataforma (depois dos Steps 14 a 19).**
  - `src/personal-income/application/*.test.ts` com os dublês: cada operação, erros e a reação a `AccountDeleted`;
  - `src/income-split/application/*.test.ts` atualizados: consentimento, visibilidade, retirada, leitura e reação a `MembershipEnded`;
  - `src/platform/events/*.test.ts`: `bus.subscribersOf('AccountDeleted')` com Organizers antes de PersonalIncome;
  - `src/platform/log/logger.test.ts`: os cinco códigos novos saem como estão, nunca `unknown`; nenhum valor, nome ou identificador na linha (NFR7.3, NFR7.4);
  - `tests/integration/u1-income/equivalence.test.ts`: `app.person_month_incomes` contra a renda do mês em TypeScript e as cotas SQL contra as cotas TypeScript, com os mesmos cenários aleatórios (NFR8.3);
  - `tests/integration/u1-income/events.test.ts`: exclusão de conta com dois vínculos e o mês aberto, e com uma falha forçada depois do primeiro congelamento (nada muda) (AC7.2.1, AC7.2.3, NFR3.3, NFR3.4);
  - `tests/integration/u1-income/logs.test.ts`: criar e mudar fonte e dar o consentimento registram só os códigos, sem identificadores nem valores (AC7.1.4).
  Rodar.

### Ações do servidor

- [x] **Step 21. Ações e handlers.** Em `src/app/(app)/perfil/rendimentos/`: `actions.ts` e `income-source-handlers.ts` para criar, mudar, encerrar e excluir fonte, com `assertSameOrigin` e `observe()`. Em `src/app/(app)/split-actions.ts` e `split-handlers.ts`: "dar o consentimento", e tirar "salvar renda". Em `ledger-actions.ts` e `ledger-handlers.ts`: recusar `income`. Ligar as dependências em `src/app/_server/`. (US1.1, US1.2, US1.5; NFR2.7)
- [x] **Step 22. Testes das ações (depois do Step 21).** `*-handlers.test.ts` com os dublês: sucesso, VALIDATION com os campos, outra origem recusada e erro inesperado; e `tests/integration/u1-income/server.test.ts` de outra origem em cada ação nova contra o Supabase local. Rodar.

### Telas

- [x] **Step 23. Perfil > Rendimentos (R3, parte das fontes).** `src/app/(app)/perfil/rendimentos/page.tsx` e `IncomeSourcesScreen.tsx`, com `src/ui-kit/IncomeSourceList/` e `src/ui-kit/IncomeSourceForm/`: "Como você recebe", fontes com "desde [mês]", total por mês, [+ Adicionar fonte], menu [...] (mudar a partir deste mês, encerrar a partir de um mês, excluir com o aviso de Q2), seção recolhida "Encerradas", estados vazio, carregando e erros. Item novo em `AccountItems.tsx`. `data-testid` em todo elemento interativo. (US1.1, AC1.1.1 a AC1.1.5; NFR6.1)
- [x] **Step 24. Aba Divisão (R8).** `SplitScreen.tsx` e `src/ui-kit/SplitPanel/`: estados calculada, esperando (com quem falta, em texto, e o link para Perfil > Rendimentos) e congelada; consentimento com o texto novo; visibilidade. Tirar `src/ui-kit/IncomeDialog/` e `src/ui-kit/PendingIncomeBanner/` e as referências em `HomeScreen.tsx`. (US1.2, AC1.2.1 a AC1.2.6)
- [x] **Step 25. Só gastos nas telas.** `src/ui-kit/QuickAdd/`, `EditScreen.tsx`, `CategoriesScreen.tsx` e `CategoryDialog.tsx` sem a escolha entre entrada e saída; `TransactionRow`, `BalanceCard` e `MonthlyBars` sem o caminho de entrada (o painel geral muda de verdade em U4); `src/monthly-overview/domain/csv.ts` sem entradas; `messages.ts` sem os textos de entrada. (US1.5, AC1.5.1, AC1.5.2)
- [x] **Step 26. Testes das telas (depois dos Steps 23 a 25).**
  - Componentes (Vitest, Testing Library): `IncomeSourceList`, `IncomeSourceForm`, `IncomeSourcesScreen`, `SplitPanel`, `SplitScreen` e `QuickAdd` (sem entrada);
  - ponta a ponta em `e2e/u1-income/` (Chromium Pixel 7, `pt-BR`, axe): `sources.spec.ts` (criar, mudar e encerrar só com o teclado; AC1.1.1 a AC1.1.5), `split.spec.ts` (duas contas: esperando e depois calculada; AC1.2.1 a AC1.2.3), `quick-add.spec.ts` (só gasto e entrada recusada pelo servidor; AC1.5.1, AC1.5.2); os testes de `e2e/u6/` que usavam a renda por vínculo passam a usar as fontes ou saem;
  - desempenho em `tests/integration/u1-income/performance.test.ts`: 10 aquecimentos e 100 medidas para `app.month_split`, a lista de fontes, as escritas e o congelamento, com os cenários de NFR1.1 a NFR1.4; contagem de instruções do congelamento com `pg_stat_statements` (`create extension if not exists`, `set pg_stat_statements.track = 'all'` e `pg_stat_statements_reset()` como `postgres`, que funciona sem superusuário no Supabase local), conferindo o mesmo número com 3 e 36 meses e com 2 e 10 membros, e um teto folgado de 20 recontado sobre a função real (NFR1.7, revisão do desenho não funcional).
  Rodar.

### Publicação e documentação

- [x] **Step 27. Conferência de homologação.** Em `e2e/homologacao/entrega.spec.ts`, depois do gasto e antes de gravar o cookie do Lighthouse, abrir Perfil > Rendimentos e ver o título da seção pelo `data-testid` `income-sources-title`. Só leitura. (Q1 do desenho de infraestrutura)
- [x] **Step 28. Exposição do esquema `app` nos ambientes hospedados.** Acrescentar a `scripts/check-auth-config.mjs` (que já roda na parte "migrar" do `deliver.yml`) a conferência de que a API de dados do projeto não expõe o esquema `app`, pela API de gestão do Supabase que o script já usa; e um passo em `docs/operacao/ambientes.md`. (NFR2.4, revisão do desenho de infraestrutura)
- [x] **Step 29. Documentos de operação.** `docs/operacao/observabilidade.md`: códigos novos e a consulta do p95 com `route like 'income_source.%'`. `docs/operacao/backup.md`: seção "Backup da homologação" (o mesmo roteiro com `BACKUP_DB_URL` da homologação, o arquivo renomeado para `orcabeto-homologacao-<data>`, e como restaurar só os dados num Supabase local para consulta, já que o despejo não leva o histórico de migrações). `docs/operacao/volta-atras.md`: seção "Migração da renda (U1)". (NFR10.2, NFR10.3, NFR7.3)
- [x] **Step 30. Modelo de PR.** Em `.github/pull_request_template.md`, uma caixa para "backup da homologação feito" em PR para `develop` com migração que apaga dados, e uma nota de que a exceção declarada da renda (U1) dispensa a caixa de compatibilidade com a publicação anterior. (NFR10.2, revisão do desenho de infraestrutura)
- [x] **Step 31. Rodar `npm run verify` inteiro** e corrigir o que falhar, sem baixar o piso de 80%.

## Assumptions

Nenhuma. Toda tabela, coluna e índice do plano vem de `entities.md`, `rules.md` ou do desenho não funcional.

## Arquivos da pessoa que o plano muda

Pela regra dos arquivos que já existiam: `eslint.config.mjs` (Step 1, regra de acesso ao banco), `.github/pull_request_template.md` (Step 30), `scripts/check-auth-config.mjs` (Step 28) e `docs/operacao/*.md` (Steps 28 e 29). Cada mudança está no seu passo e vem de um requisito ou de uma revisão.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.",
  "scope": "feature",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.\n\n- **Methodology**: test-after\n- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A, na intenção 261127-finance-organizer), em vez de TDD ou de uma cadência mista para as regras de acesso; o código da primeira entrega segue essa cadência, com os testes de cada camada ao lado do código (`src/**/*.test.ts(x)`) e por unidade (`tests/integration/u1` a `u7`, `e2e/u1` a `u7`).\n- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.\n- **Cobertura**: piso de 80% de cobertura de linhas, configurado em `vitest.config.ts`; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso. O piso não pode ser reduzido para fazer uma etapa passar.\n- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.\n- **Camadas**: unidade (Vitest, com os dublês em memória de `src/testing/`), componentes (Vitest com Testing Library e jsdom), integração contra o Supabase local com todas as migrações reaplicadas do zero (RLS por papel e por não membro, funções restritas, concorrência e migração sobre dados existentes) e ponta a ponta com Playwright (Chromium emulando Pixel 7, `pt-BR`, com verificação de acessibilidade pelo axe) contra `next build` e `next start`.\n- `npm run verify` roda tudo na ordem tipos -> lint -> formatação -> unidade -> integração -> ponta a ponta -> cobertura, na sua máquina e no CI.\n- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge.\n- Depois de cada merge em `develop`, a entrega confere a homologação publicada com um teste ponta a ponta usando a conta de teste fixa; uma falha deixa `entrega-homologacao` vermelha e bloqueia a promoção para `main`.\n- Regras que existem em TypeScript e em SQL (divisão proporcional, parcelas) têm testes de equivalência; toda mudança de schema ou de função SQL também atualiza os dublês em memória (`src/testing/in-memory.ts`)."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:103eb147034d314fc0bd4ee0d83032e76f23a682a9a718ea893108ab4b42a543",
  "contract_sha256": "sha256:4181c5eca975d646102b18b73ddaa3996683cdf76125be1e39f88586ba6633e0"
}
```
