# Plano de código — U6 (caixinhas)

## Summary

- Builds: as caixinhas (criar, aplicar, resgatar, atualizar valor, histórico, arquivar e restaurar), as aplicações e os resgates no saldo, o patrimônio total, o bloco do painel e a tela Investimentos
- Touches: `supabase/migrations/<ts>_u6_savings.sql`, `src/savings/`, `src/personal-balance/`, `src/app/(app)/investimentos/`, `src/app/(app)/painel/`, `src/platform/events/`, `src/testing/in-memory.ts`, `scripts/seed-dashboard-reference.mjs`, `docs/operacao/`
- Tests: cerca de 75 testes novos: unidade (domínio, casos de uso, porta e PersonalBalance), componentes (R13, diálogos e bloco), integração no Supabase local (RLS, funções, concorrência, exclusão e plano) e ponta a ponta com axe

**Entradas:**
- o desenho funcional (`entities.md`, `rules.md`, `functional-spec.md`);
- os requisitos não funcionais e o desenho técnico de U6;
- o desenho de infraestrutura e o pipeline de U6;
- `contract-summary` (contratos 5, 8 e 10);
- `unit-of-work.md` e `requirements.md`.

As revisões das etapas de desenho deixaram dois achados menores para o código. Este plano os resolve:
- **o teto de caixinhas com INSERTs ao mesmo tempo:** o gatilho trava por pessoa com `pg_advisory_xact_lock`;
- **a corrida da mesma chave de idempotência:** a trava da caixinha vem antes da busca pela chave, e um 23505 é tratado relendo a linha.

**Branch:** `feature/slice-3-savings`, recriada a partir de `develop` atualizado (`cicd-pipeline.md`). Até o PR #12 (pacote de usabilidade) e a fatia 2 estarem em `develop`, o código é escrito sobre `feature/usability-quick-wins`, que já tem os dois, e a branch é refeita na hora do pull request.

**Metodologia:** test-after, camada por camada (Testing Contract abaixo).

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

## Passos

### Estrutura e executor de testes

- [x] **Step 1. Estrutura do módulo.** Criar `src/savings/` com `domain/`, `application/`, `infrastructure/` e `contracts/`. Criar também `src/savings/contracts/savings-port.v1.ts`, com a `SavingsPortV1` do contrato 8 e os acréscimos de `functional-spec.md`:
  - `createBox(name, initialValueCents?)`;
  - `renameBox`, `restoreBox` e `deleteMovement`;
  - `listBoxMovements(boxId, cursor?)`, que devolve `{ items, nextCursor }`;
  - `SavingsMovementV1`.

  Origem: US5.1; contrato 8; BR1.1, BR1.2, BR1.8 e BR1.10.
- [x] **Step 2. Executor de testes.** Conferir que estes comandos rodam no projeto como está, e registrá-los em `unit-test-instructions.md`:
  - `npx vitest run --project unit src/savings`;
  - `npx vitest run --project integration tests/integration/u6-savings`.

  Os testes de integração ficam em `tests/integration/u6-savings/` e os ponta a ponta em `e2e/u6-savings/`, porque `tests/integration/u6/` e `e2e/u6/` já são da primeira entrega.

### Banco (modelo de dados e comportamento)

- [x] **Step 3. Migração `supabase/migrations/<timestamp>_u6_savings.sql`.** Só acrescenta (NFR10.12). Cria:
  - **a tabela `app.savings_box`** (entidade SavingsBox; BR1.1, BR1.2, BR1.7, BR1.8; NFR2.39):
    - colunas `id`, `person_id` (padrão `auth.uid()`, referência a `app.user_profile` sem cascata), `name`, `current_value_cents bigint`, `archived_at` e `created_at`;
    - os CHECKs `savings_box_name_chk`, `savings_box_value_chk` e `savings_box_archive_chk`;
    - os índices `savings_box_name_uidx`, único parcial em `(person_id, lower(name))` onde `archived_at` é nulo, e `savings_box_person_idx`;
    - RLS ligada e forçada, com as políticas de SELECT, INSERT e UPDATE da própria pessoa;
    - os privilégios por coluna de `security-design.md`;
  - **o gatilho `app.savings_box_limit_guard`**, BEFORE INSERT, que recusa com 23514 a 101ª caixinha da pessoa (NFR2.39, achado da revisão). Ele usa `pg_advisory_xact_lock(hashtextextended('savings_box:' \|\| person_id::text, 0))` antes de contar, para dois INSERTs ao mesmo tempo não passarem do teto;
  - **a tabela `app.savings_movement`** (entidade SavingsMovement; BR1.4, BR1.6, BR1.9 a BR1.11; NFR2.40):
    - colunas `id`, `box_id`, `person_id`, `kind`, `amount_cents bigint`, `occurred_on`, `month`, `idempotency_key` e `created_at`;
    - os CHECKs de tipo, valor, chave e mês;
    - os índices `savings_movement_key_uidx`, `savings_movement_month_idx` e `savings_movement_box_idx`;
    - RLS ligada e forçada, só com SELECT;
  - **as funções `app.savings_invest`, `app.savings_redeem` e `app.delete_savings_movement`** (NFR2.41, NFR3.44 a NFR3.46), na ordem: sessão, trava da caixinha (`for update`), chave de idempotência, regras e invalidação. Um `unique_violation` na chave é tratado relendo a linha: o mesmo conteúdo devolve o `id` dela, e um conteúdo diferente dá 22023 `idempotency.mismatch`;
  - **a função `app.delete_my_savings_on_account_deletion`** (NFR2.42, BR3.3);
  - **os privilégios das quatro funções.**

  Também é aqui que entra `x-subscribers` de `AccountDeleted` em `src/platform/events/catalog.asyncapi.yaml`, com "Savings (U6)".
- [x] **Step 4. Testes do banco** (`tests/integration/u6-savings/`). Em cada teste, o banco é refeito com todas as migrações.
  - `schema.test.ts`: RLS ligada e forçada nas duas tabelas. Também confere os privilégios de tabela e de coluna, os CHECKs, os índices e o catálogo das funções (dono `postgres`, `prosecdef`, `search_path = ''`, sem EXECUTE para `anon`). NFR2.39 a NFR2.42.
  - `isolation.test.ts`: Rafa, da mesma Casa, e uma pessoa de fora não leem nem mudam caixinhas e movimentos de Ana. INSERT, UPDATE e DELETE diretos em `savings_movement` dão 42501. AC7.1.1, AC7.1.2.
  - `functions.test.ts`:
    - aplicar, resgatar acima do valor (`redeem.aboveValue`), datas fora do intervalo, sem patrimônio (NOT_FOUND), arquivada (CONFLICT);
    - apagar o movimento de outra pessoa ou um que não existe (NOT_FOUND), apagar uma aplicação que deixaria a caixinha negativa;
    - teto de valor;
    - a marca em `app.balance_dirty_log` a partir do mês;
    - falha forçada que desfaz tudo.

    BR1.4, BR1.6, BR1.9, BR1.10; NFR3.44, NFR3.49.
  - `concurrency.test.ts`:
    - dois resgates ao mesmo tempo (NFR3.45);
    - a mesma chave ao mesmo tempo, que deixa uma linha (NFR3.46);
    - a mesma chave com outro valor (`idempotency.mismatch`);
    - dois INSERTs de caixinha no teto.
  - `account-deletion.test.ts`:
    - a exclusão apaga tudo e não grava em `balance_dirty_log`;
    - uma falha forçada desfaz a exclusão;
    - chamar a função fora da exclusão dá 42501.

    AC7.2.1, AC7.2.3; NFR3.47.
  - `migration.test.ts`: os testes de integração de U1 a U5 passam sobre o banco migrado (NFR10.12).

### Repositório (acesso a dados)

- [x] **Step 5. Repositório e erros.**
  - `src/savings/infrastructure/savings-repository.ts`:
    - `listMyBoxes` e `listBoxMovements` (paginação por `(occurred_on, id)`, 50 por página; NFR1.64);
    - `getMonthlyMovements`, uma consulta agrupada por mês (NFR1.58);
    - `getBoxesTotal`;
    - `createBox`, `renameBox`, `updateValue`, `archiveBox` e `restoreBox`, pelo UPDATE da RLS;
    - `invest`, `redeem` e `deleteMovement`, por `select app.savings_*(...)` dentro de um savepoint, como `card-share-repository.ts`;
    - `deleteOnAccountDeleted`.
  - `src/savings/infrastructure/savings-errors.ts`: traduz P0002 em NOT_FOUND, 23514 e 23505 em CONFLICT, e 22023 em VALIDATION com o código de detalhe.
- [x] **Step 6. Testes do repositório.**
  - `tests/integration/u6-savings/savings-port.test.ts` roda o conjunto de contrato do Step 9 contra o banco local (NFR8.12).
  - `plans.test.ts` confere, com `EXPLAIN` e o volume de referência de U6, que não há `Seq Scan` em `app.savings_movement` (NFR1.60).
  - `performance.test.ts` mede o p95 de `getMonthlyMovements` (até 100 ms) e das ações (até 300 ms). NFR1.58, NFR1.59.

### Regras e casos de uso (lógica de negócio)

- [x] **Step 7. Domínio e aplicação do Savings.**
  - `src/savings/domain/savings-box.ts`: nome (BR1.1), valor e teto (BR1.2, BR1.7), arquivar e restaurar (BR1.8), as funções puras que devolvem `Result`.
  - `src/savings/domain/movement.ts`: valor, intervalo de datas (BR1.9) e o efeito de apagar (BR1.10).
  - `src/savings/application/savings-port.ts`: a `SavingsPortV1` sobre o repositório, com validação zod e tradução de erros.
  - `src/savings/application/on-account-deleted.ts`: a reação a `AccountDeleted`.
- [x] **Step 8. PersonalBalance.**
  - Em `src/personal-balance/domain/month-balance.ts`, `investedCents` e `redeemedCents` passam a vir de uma entrada nova por mês, no lugar dos zeros (BR2.1, FR7.1).
  - Em `src/personal-balance/application/personal-balance-port.ts`:
    - o cálculo lê `getMonthlyMovements` uma vez, a partir do primeiro mês sem resumo (NFR1.58);
    - `getTotalWealth` soma `getBoxesTotal` no mês atual e recusa outro mês com VALIDATION `month.notCurrent` (BR2.3).
  - `src/app/_server/personal-balance-deps.ts` liga a porta do Savings.
  - O registro de eventos (`src/platform/events/registry.ts`) ganha "Savings (U6)" logo depois de "PersonalBalance (U4)" (NFR3.47).
- [x] **Step 9. Testes da lógica.**
  - `src/savings/domain/savings-box.test.ts` e `movement.test.ts`: de 6 a 8 cada.
  - `src/savings/contracts/savings-port.contract.ts`: o conjunto de testes de contrato.
  - `src/savings/application/savings-port.test.ts`: roda o conjunto de contrato contra os dublês.
  - `src/personal-balance/domain/month-balance.test.ts`: AC5.1.1, AC5.1.2, AC5.1.4 e o critério de FR7.1 (R$ 12.680,00). NFR3.43.
  - `personal-balance-port.test.ts`: `getTotalWealth`, com o exemplo de R13 (R$ 20.680,00) e o mês passado recusado.
  - O teste de ordem `subscribersOf("AccountDeleted")`.
  - `src/savings/application/logging.test.ts`: as rotas `savings.*`, sem nome nem valores (NFR7.27, NFR7.28).

### Dublês

- [x] **Step 10. Dublês em memória.** `src/testing/in-memory.ts` ganha as caixinhas, os movimentos e as mesmas regras e códigos das funções do banco, com o teto, a idempotência e a exclusão (NFR8.12, `team.md`). Eles são testados pelo conjunto de contrato do Step 9.

### Servidor (ações)

- [x] **Step 11. Ações do servidor.**
  - `src/app/_server/savings-use-cases.ts` e `src/app/(app)/investimentos/savings-handlers.ts`, com as ações `actions.ts`:
    - `savings.create`, `savings.rename`, `savings.update_value`, `savings.archive` e `savings.restore`;
    - `savings.invest`, `savings.redeem` e `savings.delete_movement`;
    - `savings.movements`.
  - Cada ação usa `handle(route, schema, run)` com `isSameOrigin` e chama `revalidatePath("/painel")` e `revalidatePath("/investimentos")` (NFR9.3).
- [x] **Step 12. Testes das ações.** `savings-handlers.test.ts`, com de 6 a 8 testes:
  - a entrada inválida;
  - a origem diferente;
  - a tradução de NOT_FOUND, CONFLICT e VALIDATION;
  - a revalidação;
  - a chave de idempotência repassada.

### Telas (comportamento do front-end)

- [x] **Step 13. Tela Investimentos (R13).**
  - `src/app/(app)/investimentos/page.tsx` faz uma leitura só no servidor, com `Promise.all` (NFR1.61).
  - `SavingsScreen.tsx` tem:
    - o topo (total, saldo e patrimônio), a lista e a seção "Arquivadas";
    - os diálogos `SavingsBoxDialog` (criar e renomear, com "Quanto ela já tem"), `MovementDialog` (aplicar e resgatar, com a data, o aviso de saldo negativo em `role="status"` e a chave criada ao abrir) e `UpdateValueDialog`;
    - o histórico com "Ver mais" e apagar com `ConfirmDialog`;
    - o estado sem patrimônio (NFR3.49);
    - os estados vazio, carregando e erro.

    Os componentes do UiKit usados são `AmountField`, `TextField`, `ConfirmDialog`, `States` e `BlockErrorBoundary`. Também é criado `error.tsx`.
  - Os destinos da barra inferior (`src/ui-kit/BottomNav/destinations.ts`) passam a marcar `/investimentos` como parte do Painel.
  - Origem: F1 a F7, BR1.1 a BR1.10, NFR6.8.
- [x] **Step 14. Bloco do painel e frases do patrimônio.**
  - `src/app/(app)/painel/blocks.tsx` ganha `SavingsBlock`, dentro de `Suspense` e `BlockErrorBoundary`. Ele mostra "<n> caixinhas" e o total, ou o convite, e leva a `/investimentos`.
  - O topo do painel ganha "+ Resgates" quando há resgate no mês, e "Patrimônio total (saldo + caixinhas)" só no mês atual. BR2.4, F8, NFR1.62.
  - A frase "Não conte o que está nas caixinhas: elas entram no patrimônio total." entra no `StartingWealthForm` (boas-vindas e perfil). BR1.3, F9.
- [x] **Step 15. Testes das telas.**
  - Componentes:
    - `SavingsScreen.test.tsx`, de 8 a 10 testes, cobrindo os fluxos, os erros que mantêm o digitado, os avisos em texto e o estado sem patrimônio;
    - `savings-block.test.tsx`, de 4 a 5;
    - o teste de `StartingWealthForm` com a frase.
  - Ponta a ponta (`e2e/u6-savings/`):
    - `savings.spec.ts`: criar com valor inicial, aplicar com o aviso de negativo, resgatar negado, atualizar o valor, apagar um movimento, arquivar e restaurar, e o bloco no painel. AC5.1.1 a AC5.1.6.
    - `a11y-keyboard.spec.ts`: axe nos temas claro e escuro, e criar, aplicar e resgatar só com o teclado. NFR6.8.
    - `performance.spec.ts`: R13 em até 3 s com 4G simulado e 20 caixinhas. NFR1.61.

### Entrega e configuração

- [x] **Step 16. Semente e conferência de homologação.**
  - `scripts/seed-dashboard-reference.mjs` ganha, de forma idempotente, duas caixinhas da conta de teste ("Reserva (referência)" e "Viagem (referência)").
    - Elas são criadas pelo INSERT da RLS com a sessão da conta, só quando não existem pelo nome.
    - As aplicações passam por `app.savings_invest` com chaves fixas (`seed-u6-1`, `seed-u6-2`). A repetição a cada push devolve o mesmo movimento, sem duplicar.
    - O teto de 100 nunca é atingido.
  - `e2e/homologacao/entrega.spec.ts` abre o painel, confere o bloco "Investimentos" e abre R13.
  - Origem: `cicd-pipeline.md` e os achados da revisão de infraestrutura.

  O Lighthouse de homologação continua medindo o painel e a fatura. R13 é medida no CI, e isso fica escrito em `docs/operacao/observabilidade.md`.
- [x] **Step 17. Configuração.** Nenhuma variável nova (NFR5.6). `vitest.config.ts` não muda: o piso de 80% continua.

### Documentação e rastreabilidade

- [x] **Step 18. Operação.**
  - `docs/operacao/volta-atras.md` ganha a seção U6:
    - voltar o código;
    - apagar os resumos de quem tem movimentos;
    - a exclusão de conta depois de voltar o código: rodar `app.delete_my_savings_on_account_deletion` não é possível sem o código novo, então a seção manda apagar à mão as linhas de `app.savings_movement` e `app.savings_box` da pessoa antes de excluir a conta, como a seção de U5 faz com os cartões (achado da revisão de infraestrutura).
  - `docs/operacao/observabilidade.md` ganha o filtro `savings.*` e a tabela `app.savings_movement` no tamanho do banco.
  - `docs/operacao/liberacao.md` ganha a linha de U6.
- [ ] **Step 19. Rastreabilidade e resumo.** `code-summary.md` e `traceability.json` ligam cada BR e NFR de U6 ao arquivo que o implementa.

## Requisito e passo

| Origem | Passos |
|---|---|
| US5.1 (AC5.1.1 a AC5.1.6), FR14.1 a FR14.6 | 1, 3, 5, 7, 8, 13, 14, 15 |
| FR7.1, FR7.4, FR7.5, NFR9 | 3, 8, 9, 11, 13 |
| FR8.8 | 14, 15 |
| US7.1 (AC7.1.1, AC7.1.2, AC7.1.4), FR17.1, NFR2, NFR7 | 3, 4, 9 |
| US7.2 (AC7.2.1, AC7.2.3), FR17.3 | 3, 4, 8 |
| NFR1 | 6, 13, 15 |
| NFR3, NFR8 | 4, 9, 10 |
| NFR10 | 4, 16, 18 |

## Assumptions

- `app.savings_box_limit_guard` e o teto de 100 caixinhas por pessoa (Step 3) não vêm de nenhum requisito. Vieram da revisão dos requisitos não funcionais, para o patrimônio total nunca passar do inteiro seguro e para limitar abuso.
