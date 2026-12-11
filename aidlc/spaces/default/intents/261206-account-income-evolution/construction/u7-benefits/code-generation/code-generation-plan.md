# Plano de código — U7 (VR/VA e textos legais)

## Summary

- Builds: os benefícios VR e VA (cadastrar, renomear, arquivar, restaurar, recargas e histórico), o "Pago com" do gasto e da série, o saldo e o "Onde gastei", o bloco do painel e a política de privacidade 2026-12-v2
- Touches: `supabase/migrations/<ts>_u7_benefits.sql`, `src/benefits/`, `src/ledger/`, `src/personal-balance/`, `src/account/legal/`, `src/proxy.ts`, `src/ui-kit/`, `src/app/(app)/vr-va/`, `src/app/(app)/painel/`, `src/testing/in-memory.ts`, `scripts/seed-dashboard-reference.mjs`, `docs/operacao/`
- Tests: cerca de 90 testes novos: unidade (domínio, casos de uso, porta, Ledger e PersonalBalance), componentes (R14, PaidWithField e bloco), integração no Supabase local (RLS, gatilho, funções, concorrência, organizador deixado, exclusão e plano) e ponta a ponta com axe

**Entradas:**
- o desenho funcional (`entities.md`, `rules.md`, `functional-spec.md`) e as duas revisões dele;
- os requisitos não funcionais e o desenho técnico de U7, com as revisões;
- o desenho de infraestrutura e o pipeline de U7;
- `contract-summary` (contratos 3, 9, 10, 12, 14 e 15);
- `unit-of-work.md` e `requirements.md`.

As revisões das etapas de desenho deixaram pontos que este plano fecha:
- **o gatilho do Pago com** roda em todo INSERT e UPDATE, com o nome `zz_paid_with_benefit_guard`, depois dos gatilhos de dono e de cartão, e só a autora muda a marca;
- **arquivar e restaurar** passam só pelas funções, sem UPDATE direto de `archived_at`;
- **a semente** é idempotente pela chave fixa da recarga e só cria o VR quando a conta não tem um ativo.

**Branch:** `feature/slice-4-benefits`, que já recebeu `origin/develop` com a fatia 3 (PR #13).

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

- [x] **Step 1. Estrutura do módulo.** Criar `src/benefits/` com `domain/`, `application/`, `infrastructure/` e `contracts/`. Criar `src/benefits/contracts/benefits-port.v1.ts`, com a `BenefitsPortV1` do contrato 9 e os acréscimos de `functional-spec.md`:
  - `createBenefit(kind, name)`, `renameBenefit`, `archiveBenefit` e `restoreBenefit`;
  - `listBenefits()`, com o saldo de cada um;
  - `recharge(benefitId, amountCents, rechargedOn, idempotencyKey)`, `listRecharges(benefitId, cursor?)` e `deleteRecharge`;
  - `getUsage(benefitId, month)` e `isMyActiveBenefit(benefitId)`.

  Em `src/ledger/contracts/ledger-port.v2.ts`, acrescentar:
  - `paidWithBenefitId`, na escrita do gasto e da série;
  - `paidWithBenefit`, na leitura (`{ benefitId, kind } | "other" | null`);
  - `getBenefitUsage`.

  Origem: US6.1 a US6.3; contratos 3 e 9; BR1.1, BR1.5, BR2.5.
- [x] **Step 2. Executor de testes.** Conferir que estes comandos rodam no projeto como está, e registrá-los em `unit-test-instructions.md`:
  - `npx vitest run --project unit src/benefits`;
  - `npx vitest run --project integration tests/integration/u7-benefits`.

  Os testes de integração ficam em `tests/integration/u7-benefits/` e os ponta a ponta em `e2e/u7-benefits/`, porque `tests/integration/u7/` e `e2e/u7/` já são da primeira entrega.

### Banco (modelo de dados e comportamento)

- [x] **Step 3. Migração `supabase/migrations/<timestamp>_u7_benefits.sql`.** Só acrescenta (NFR10.14). Cria:
  - **a tabela `app.benefit`** (entidade Benefit; BR1.1, BR1.6, BR4.1; NFR2.44):
    - as colunas e os CHECKs de tipo e de nome;
    - `benefit_active_kind_uidx`, único parcial;
    - RLS ligada e forçada;
    - os privilégios por coluna, só `insert (kind, name)` e `update (name)`;
  - **a tabela `app.benefit_recharge`** (entidade BenefitRecharge; BR1.3, BR1.5; NFR2.45):
    - as colunas e os CHECKs;
    - `benefit_recharge_key_uidx` e `benefit_recharge_history_idx`;
    - RLS com SELECT, INSERT e DELETE;
    - o gatilho `app.benefit_recharge_guard`;
  - **as colunas `paid_with_benefit_id`** em `app.transaction` e `app.recurring_series`, `references app.benefit(id) on delete set null`, com os GRANTs de insert e update por coluna e os índices parciais (NFR1.66, NFR2.53);
  - **o gatilho `zz_paid_with_benefit_guard`**, com a função `app.check_paid_with_benefit()`, nas duas tabelas, como em `security-design.md` (NFR2.46): quem muda a marca, quando conferir e as cinco condições;
  - **as funções** `app.archive_benefit`, `app.restore_benefit`, `app.my_benefit_balances`, `app.my_benefit_usage` e `app.delete_my_benefits_on_account_deletion` (NFR2.47 a NFR2.49);
  - **as recriações:**
    - `app.ensure_series_month`, com o corpo da versão de U3 e a cópia de `paid_with_benefit_id` (NFR3.53);
    - `app.my_share_inputs`, com o corpo da versão de U5 e `and t.paid_with_benefit_id is null` (NFR3.50);
  - **os privilégios** de todas as funções novas.

  No mesmo passo:
  - o snapshot vai para `supabase/migrations/meta/`;
  - `src/platform/db/schema.ts` ganha as tabelas e as colunas;
  - `x-subscribers` de `AccountDeleted`, em `src/platform/events/catalog.asyncapi.yaml`, ganha "Benefits (U7)";
  - `tests/integration/u1/rls.test.ts` ganha `benefit` e `benefit_recharge` em `LATER_APP_TABLES`, com o comentário.
- [x] **Step 4. Testes do banco** (`tests/integration/u7-benefits/`). Em cada teste, o banco é refeito com todas as migrações.
  - `schema.test.ts`:
    - RLS ligada e forçada nas duas tabelas;
    - os privilégios de tabela e de coluna, inclusive o UPDATE de `archived_at` recusado;
    - os CHECKs e os índices;
    - o catálogo das funções: dono `postgres`, `prosecdef`, `search_path = ''` e sem EXECUTE para `anon`.

    NFR2.44, NFR2.45, NFR2.53.
  - `isolation.test.ts`: Rafa, da mesma Casa, e uma pessoa de fora não leem nem mudam o benefício e as recargas de Ana; a recarga no benefício de outra pessoa falha. AC7.1.1, AC7.1.2.
  - `paid-with.test.ts`, sobre o gatilho:
    - os seis casos: benefício de outra pessoa, arquivado, gasto Dividido, "Só de", com cartão, e no Pessoal, que é aceito;
    - outro membro tira, troca e põe a marca: 42501;
    - outro membro muda `split_mode`: 23514;
    - um INSERT só com `split_mode` e sem benefício continua valendo;
    - editar o valor de um gasto antigo com benefício arquivado continua valendo.

    AC6.2.3; BR2.1, BR2.4; NFR2.46, NFR3.54.
  - `functions.test.ts`:
    - arquivar solta só as séries da pessoa;
    - restaurar com outro ativo dá CONFLICT;
    - o benefício de outra pessoa dá NOT_FOUND;
    - o saldo e o uso, também depois de sair do organizador;
    - a série copia a marca na geração do mês.

    BR1.2, BR1.6, BR1.7; NFR2.47, NFR2.48, NFR3.53.
  - `concurrency.test.ts`:
    - arquivar e abrir o mês seguinte ao mesmo tempo (NFR3.52);
    - a mesma chave de recarga ao mesmo tempo, e com outro valor (NFR3.51).
  - `account-deletion.test.ts`:
    - a exclusão apaga as recargas e os benefícios e deixa os gastos com o vínculo vazio;
    - uma falha forçada desfaz tudo;
    - a função fora da exclusão dá 42501.

    AC7.2.1, AC7.2.3; NFR2.49, NFR3.55.
  - `balance.test.ts`:
    - o gasto com benefício conta zero em `my_share_inputs`;
    - trocar o Pago com marca `app.balance_dirty_log` a partir do mês.

    NFR3.50, NFR3.56.
  - `migration.test.ts`: os testes de U1 a U6 passam sobre o banco migrado (NFR10.14).

### Repositório (acesso a dados)

- [x] **Step 5. Repositórios e erros.**
  - `src/benefits/infrastructure/benefit-repository.ts`:
    - `listBenefits`, pela RLS e por `app.my_benefit_balances`;
    - `createBenefit` e `renameBenefit`, pela RLS;
    - `archiveBenefit` e `restoreBenefit`, pelas funções, dentro de um savepoint;
    - `recharge`: um INSERT num savepoint, com a releitura pela chave num `unique_violation`;
    - `listRecharges`, com paginação por `(recharged_on, id)` e 50 por página;
    - `deleteRecharge`, `getUsage`, `isMyActiveBenefit` e `deleteOnAccountDeleted`.
  - `src/benefits/infrastructure/benefit-errors.ts`:
    - P0002 vira NOT_FOUND;
    - 23505 e 23514 viram CONFLICT ou VALIDATION, conforme o código de detalhe;
    - 22023 vira VALIDATION.
  - **Ledger:**
    - `transaction-repository.ts` e `recurring-series-repository.ts` gravam `paid_with_benefit_id`;
    - a leitura faz o `left join app.benefit` e monta `paidWithBenefit`;
    - o UPDATE da edição lista só as colunas que mudaram;
    - `getBenefitUsage` delega à leitura restrita;
    - `ledger-errors.ts` traduz `benefit.notUsable`.

    NFR2.50, NFR3.54.
- [ ] **Step 6. Testes dos repositórios.**
  - `tests/integration/u7-benefits/benefits-port.test.ts` roda o conjunto de contrato do Step 9 contra o banco local (NFR8.12a).
  - `masking.test.ts`: outro membro lê o gasto pelo repositório e recebe `"other"`; a autora recebe o tipo (NFR2.50).
  - `recharges.test.ts`: 120 recargas em 3 páginas (NFR1.72).
  - `plans.test.ts`: sem `Seq Scan` em `app.transaction` nas duas leituras (NFR1.66).
  - `performance.test.ts`: o p95 das leituras, até 100 ms, e o das ações, até 300 ms, com o volume de referência (NFR1.65, NFR1.67, NFR1.68).

### Regras e casos de uso (lógica de negócio)

- [x] **Step 7. Domínio e aplicação do Benefits.**
  - `src/benefits/domain/benefit.ts`: tipo e nome (BR1.1), arquivar e restaurar (BR1.6) e o saldo (BR1.2, BR1.4).
  - `src/benefits/domain/recharge.ts`: valor e data até hoje (BR1.3).
  - `src/benefits/domain/usage.ts`: o agrupamento e o "Organizador que você deixou" (BR1.7).
  - `src/benefits/application/benefits-port.ts`: a `BenefitsPortV1` sobre o repositório, com validação zod e tradução de erros.
  - `src/benefits/application/on-account-deleted.ts`: a reação a `AccountDeleted`.
- [x] **Step 8. Ledger e PersonalBalance.**
  - `src/ledger/domain/transaction-rules.ts` ganha a regra do Pago com: só Só minha ou Pessoal, sem cartão e sem parcelas (BR2.1, BR2.2, BR2.4).
  - `record-transaction.ts`, `edit-transaction.ts`, `change-ownership.ts` e `manage-recurring.ts` conferem `isMyActiveBenefit` e a regra, e devolvem `VALIDATION benefit.notUsable`.
  - `src/personal-balance/domain/expense-lines.ts` e `share-lines.ts` ignoram o gasto com `paidWithBenefit` (BR2.3).
  - O registro de eventos ganha "Benefits (U7)" logo depois de "Savings (U6)" (NFR3.55).
  - `src/monthly-overview/application/export-transactions.ts` continua sem a marca (NFR2.51).
- [ ] **Step 9. Testes da lógica.**
  - `src/benefits/domain/*.test.ts`: de 6 a 8 em cada arquivo.
  - `src/benefits/contracts/benefits-port.contract.ts`: o conjunto de testes de contrato.
  - `src/benefits/application/benefits-port.test.ts`: roda o conjunto de contrato contra os dublês.
  - Testes do Ledger: o Pago com no registro, na edição, na troca de dono e na série, e a recusa com benefício arquivado.
  - PersonalBalance:
    - AC6.2.1 (R$ 60,00 no Pessoal) e AC6.2.2 (R$ 90,00 na Casa) não mudam o saldo;
    - o teste de equivalência entre TS e SQL, com gastos pagos com benefício (NFR3.50).
  - O teste de ordem `subscribersOf("AccountDeleted")`.
  - `src/benefits/application/logging.test.ts`: as rotas `benefits.*` e `benefit.notUsable`, sem nome nem valores (NFR7.30 a NFR7.32).
  - O teste de colunas da exportação, sem coluna nova.

### Dublês

- [x] **Step 10. Dublês em memória.** `src/testing/in-memory.ts` ganha `InMemoryBenefits` e, no Ledger em memória:
  - a marca, com a mesma conferência do gatilho;
  - a cópia na geração do mês;
  - o arquivamento, que solta as séries;
  - as leituras de saldo e de uso.

  Os dublês são testados pelo conjunto de contrato do Step 9 (NFR8.12a).

### Servidor (ações)

- [ ] **Step 11. Ações do servidor.**
  - `src/app/_server/benefits-use-cases.ts` e `src/app/(app)/vr-va/benefits-handlers.ts`, com as ações em `actions.ts`: `benefits.create`, `benefits.rename`, `benefits.archive`, `benefits.restore`, `benefits.recharge`, `benefits.delete_recharge`, `benefits.recharges` e `benefits.usage`.
  - As ações de gasto (`ledger-handlers.ts`) aceitam `paidWithBenefitId`.
  - Cada ação usa `handle(route, schema, run)` com `isSameOrigin` e chama `revalidatePath("/painel")` e `revalidatePath("/vr-va")` (NFR9.4).
- [ ] **Step 12. Testes das ações.** `benefits-handlers.test.ts`, com de 6 a 8 testes:
  - a entrada inválida;
  - a origem diferente;
  - a tradução de NOT_FOUND, CONFLICT e VALIDATION;
  - a revalidação;
  - a chave de idempotência repassada.

  `ledger-handlers.test.ts` ganha o Pago com e `benefit.notUsable`.

### Telas (comportamento do front-end)

- [ ] **Step 13. Tela VR/VA (R14).**
  - `src/app/(app)/vr-va/page.tsx` lê os benefícios e o uso com `Promise.all` (NFR1.69).
  - `BenefitsScreen.tsx` tem:
    - o cartão de cada benefício, com o saldo, o negativo em texto e a ação de recarregar;
    - "Onde gastei", com `MonthNav` e `CategoryBars`;
    - o histórico de recargas, com "Ver mais" e apagar com `ConfirmDialog`;
    - os diálogos de cadastrar, renomear, recarregar e arquivar, este com a frase das séries;
    - a seção "Arquivados", com restaurar;
    - os estados vazio, carregando e erro.

    Também é criado `error.tsx`, e cada bloco fica num `BlockErrorBoundary`.
  - `/vr-va` entra em `PROTECTED_PREFIXES` de `src/proxy.ts` e nos destinos da barra inferior.
  - Origem: F1 a F7; AC6.1.1 a AC6.1.4, AC6.3.1 a AC6.3.3; BR1.1 a BR1.7; NFR3.57, NFR6.9.
- [ ] **Step 14. Pago com, lista e painel.**
  - `src/ui-kit/PaidWithField/`: um `radiogroup` com "Conta ou cartão" e os benefícios ativos, e a frase da trava em `aria-live`.
    - Ele entra no `QuickAdd`, no `EditScreen` e no formulário da série.
    - Não aparece em compra parcelada.
    - Origem: BR2.1, BR2.2, BR2.4, F4.
  - `TransactionRow` mostra "VR", "VA" ou "VR/VA", sem sinal de menos (BR2.5).
  - `src/app/(app)/painel/blocks.tsx` ganha `BenefitsBlock`, dentro de `Suspense` e `BlockErrorBoundary`. Ele mostra o saldo de cada benefício, ou o convite, e leva a `/vr-va` (BR1.8, NFR1.70).
- [ ] **Step 15. Textos legais.**
  - `src/account/legal/privacy-policy/2026-12-v2.md`: a política, com a seção dos benefícios.
  - `src/account/legal/catalog.ts` ganha a versão, com `effectiveFrom` em 2026-12-10.
  - O teste do catálogo e o do `proxy` cobrem a versão nova e `/vr-va`.

  BR3.1, BR3.2; NFR2.52.
- [ ] **Step 16. Testes das telas.**
  - Componentes:
    - `BenefitsScreen.test.tsx`, de 8 a 10 testes;
    - `PaidWithField.test.tsx`, de 5 a 6;
    - `benefits-block.test.tsx`, de 4 a 5;
    - os testes de `TransactionRow` com as três marcas.
  - Ponta a ponta (`e2e/u7-benefits/`):
    - `benefits.spec.ts`: a demonstração do `bolt-plan` (criar o VR, recarregar, lançar na Casa um gasto pago com o VR, travado em Só minha, o saldo sem mudança e "Onde gastei"), e arquivar e restaurar. AC6.1.1 a AC6.3.3.
    - `legal.spec.ts`: uma conta que só aceitou a v1 cai em "Antes de continuar" e segue depois do aceite (BR3.2).
    - `a11y-keyboard.spec.ts`: axe nos temas claro e escuro, e o Pago com só com o teclado (NFR6.9).
    - `performance.spec.ts`: R14 em até 3 s com 4G simulado (NFR1.69).

### Entrega e configuração

- [ ] **Step 17. Semente e conferência de homologação.**
  - `scripts/seed-dashboard-reference.mjs`:
    - registra em `app.policy_acceptance` o aceite das versões atuais pela conta de teste, com `on conflict do nothing`, e exporta a lista de versões;
    - cria "VR (referência)" só quando a conta não tem um VR ativo, e uma recarga com a chave fixa `seed-reference-vr-recharge`.
  - Um teste de unidade compara essa lista com `currentVersions` do catálogo (NFR10.16).
  - `e2e/homologacao/entrega.spec.ts` abre o painel, confere o bloco "VR/VA" e abre `/vr-va`.
- [ ] **Step 18. Configuração.** Nenhuma variável nova (NFR5.7). `vitest.config.ts` não muda: o piso de 80% continua.

### Documentação e rastreabilidade

- [ ] **Step 19. Operação.** Sempre sob o título "Intenção 261206, U7: VR/VA":
  - `docs/operacao/volta-atras.md` ganha:
    - o efeito nas contas;
    - a consulta das pessoas com gastos marcados;
    - o passo de apagar os resumos delas;
    - a exclusão de conta depois de voltar o código: apagar à mão as recargas e os benefícios, como na seção de U6.
  - `docs/operacao/observabilidade.md` ganha o filtro `benefits.*` e as tabelas novas no tamanho do banco.
  - `docs/operacao/liberacao.md` ganha a fatia 4, a revisão do texto da política `2026-12-v2` e a promoção das quatro fatias.
- [ ] **Step 20. Rastreabilidade e resumo.** `code-summary.md` e `traceability.json` ligam cada BR e NFR de U7 ao arquivo que o implementa.

## Requisito e passo

| Origem | Passos |
|---|---|
| US6.1 (FR15.1, FR15.4) | 1, 3, 5, 7, 11, 13, 16 |
| US6.2 (FR15.2, FR7.3) | 3, 5, 8, 9, 14, 16 |
| US6.3 (FR15.3), FR8.8 | 3, 5, 7, 13, 14, 16 |
| US7.1 (FR16, FR17.1, FR17.2), NFR2, NFR7 | 3, 4, 9, 15, 16 |
| US7.2 (FR17.3) | 3, 4, 8 |
| NFR1 | 6, 13, 14, 16 |
| NFR3, NFR8 | 4, 9, 10 |
| NFR10 | 4, 17, 19 |

## Assumptions

- O nome `zz_paid_with_benefit_guard` funciona porque o Postgres roda os gatilhos BEFORE do mesmo evento em ordem alfabética, e os nomes dos gatilhos de dono e de cartão de hoje vêm antes. O Step 4 confere isso pelo comportamento.
- A recarga não invalida o saldo da pessoa, porque o saldo da pessoa não conta benefícios (BR2.3).
