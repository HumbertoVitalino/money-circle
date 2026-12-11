# Plano de Código — U6 Divisão proporcional à renda (`u6-income-split`)

## Summary

- Builds: a aba Divisão (T8) com renda do mês, sugestão do mês anterior, visibilidade, consentimento, cotas exatas, quem falta e meses congelados; a marca "Dividida / Individual" no registro, na edição e na lista; o congelamento e as limpezas ao sair e ao apagar o organizador.
- Touches: `src/income-split/` (novo), `src/shared-kernel/` (divisão proporcional), `src/ledger/` (`split_mode`, `getSplitExpensesTotal`), `src/platform/` (esquema, eventos, registrador), `src/ui-kit/` (IncomeDialog, painel da Divisão, seção e marca da U6), `src/app/` (aba `/divisao`), duas migrações, `docs/operacao/observabilidade.md`, `tests/integration/u6/` e `e2e/u6/`.
- Tests: cerca de 95 testes: cerca de 40 de unidade, 12 de componentes e telas, 37 de integração contra o Supabase local e 6 de ponta a ponta.

## Entradas

- Desenho funcional: `construction/u6-income-split/functional-design/` (`entities.md`, `rules.md` BR20.1–BR20.14, `functional-spec.md` F1–F6, respostas Q1–Q3).
- NFR: `construction/u6-income-split/nfr-requirements/` e `nfr-design/`, com `security-design.md` como fonte das tabelas, das regras de acesso e das funções restritas.
- Infraestrutura: nenhuma nova; o Desenho de Infraestrutura não se aplicou a esta unidade.
- Contratos: `inception/contract-design/contract-summary.md` (`LedgerPortV1.splitMode` e `getSplitExpensesTotal`, `OrganizersPortV1`, `MembershipEnded`, `OrganizerDeleted`, contrato 8).
- Unidade e requisitos: `inception/units-generation/unit-of-work.md` e `inception/requirements-analysis/requirements.md` (FR8.1–FR8.9, NFR7).

## Como ler

- **Ordem:** os passos seguem o Testing Contract (test-after): implementar a camada e, logo depois, escrever e rodar os testes dela.
- **Nomes:** código em inglês; textos da interface em português.
- **Dependências novas:** nenhuma.
- **Dinheiro:** rendas, cotas e totais sempre em inteiros de centavos; proporções em centésimos de ponto percentual (NFR5.4).

## Ajustes ao desenho, a partir das revisões

1. **Total dividido para o congelamento.** Uma função `SECURITY DEFINER` não consegue saber se foi chamada "de dentro" de outra. Por isso `app.split_expense_total` vira `private.split_expense_total(organizador, meses)`, sem `EXECUTE` para `authenticated`. Só `app.month_split` e `app.freeze_split_on_exit` a chamam, porque são do mesmo dono. A porta `getSplitExpensesTotal` continua sendo uma consulta normal sob Row Level Security.
2. **Quem pode disparar o congelamento.** `app.freeze_split_on_exit` só age sobre uma participação com `status = 'ended'` e `ended_at = now()`, isto é, encerrada nesta transação pelas funções restritas da U3. A participação encerrada já não tem pessoa. A repetição só é aceita sem efeito quando a participação já não tem renda nem preferência.
3. **Mês congelado sob concorrência.** O `for update` não trava inserções. Um gatilho `BEFORE INSERT OR UPDATE` em `monthly_income` recusa a gravação quando o mês já tem congelado no organizador. Ele cobre também a alteração que esperou uma trava e foi reavaliada.
4. **Dedução com mais de 2 membros.** Com a própria renda, a própria proporção e a cota alheia, qualquer membro pode estimar a soma das rendas e, com 2 pessoas, a renda do outro. O aviso de BR20.5 cobre o caso de 2. Com 3 ou mais, só a soma das rendas dos outros é dedutível. Fica registrado em `code-summary.md`.
5. **Prefixos do registrador.** `split` e `income` entram na lista de prefixos de `src/platform/log/logger.ts`.

## Passos

### Step 1 — Estrutura e configuração

- [x] Criar `src/income-split/` (`domain/`, `application/`, `infrastructure/`), `tests/integration/u6/` e `e2e/u6/`.
- [x] Criar `src/ui-kit/registrations/u6.ts` e listá-lo em `src/ui-kit/extension-registry.ts`: aba "Divisão" (ordem 30, visível com 2 ou mais membros ativos em compartilhado), seção do formulário `split-mode` e marca `split`.

### Step 2 — Conferir o executor de testes

- [x] Rodar `npx vitest run --project unit src/ledger src/shared-kernel src/organizers` e ver os testes da U1 à U5 verdes antes de mudar o código.

### Step 3 — Banco

- [x] Em `src/platform/db/schema.ts`, declarar as tabelas e as colunas abaixo, e gerar a migração com `npm run db:generate`.
  - `monthly_income`: `id`, `organizer_id`, `membership_id` (chave composta com o organizador), `month`, `amount_cents`, `reported_at` e `updated_at`, com os índices de `scalability-design.md`.
  - `income_sharing_settings`: `membership_id`, `organizer_id`, `visibility` e `consent_accepted_at`.
  - `split_snapshot`: `id`, `organizer_id`, `month`, `split_total_cents`, `frozen_at`, `reason_membership_id` e `reason`.
  - `split_snapshot_share`: `snapshot_id`, `membership_id`, `proportion_basis_points` e `share_cents`.
  - Coluna `split_mode` em `transaction`, `recurring_series` e `installment_purchase` (BR20.7).
- [x] Escrever à mão a migração `u6_income_split_security`:
  - Row Level Security ligado e forçado nas quatro tabelas novas, com as políticas e os privilégios por coluna de `security-design.md`;
  - `split_mode` nas colunas que membros podem alterar, nas três tabelas do Ledger;
  - preenchimento de `split` nas despesas de compartilhados existentes;
  - `private.split_expense_total` (ajuste 1);
  - as funções restritas `app.month_split`, `app.freeze_split_on_exit` (ajuste 2), `app.withdraw_income_consent` e `app.delete_organizer_income_split`;
  - o gatilho do ajuste 3.
- Histórias: US5.1–US5.6, US3.4, US4.5–US4.7, US6.2. Regras: BR20.1–BR20.14.

### Step 4 — Testes do banco

- [x] `tests/integration/u6/rls.test.ts`: não membro, outro membro e a própria pessoa nas quatro operações das tabelas novas; segundo membro só lê as próprias rendas (NFR3.26, NFR3.27).
- [x] `tests/integration/u6/functions.test.ts`:
  - `app.month_split` não traz a renda de quem escolheu `proportion`;
  - `private.split_expense_total` não pode ser executada por `authenticated`;
  - `app.freeze_split_on_exit` em três casos: válido, repetido (sem efeito) e indevido (erro);
  - retirada do consentimento;
  - limpeza do organizador como dona e como membro (NFR3.28, NFR3.29, NFR7.15, NFR9.26).
- [x] `tests/integration/u6/freeze.test.ts`:
  - meses fechados congelados;
  - mês aberto por membro novo não congelado;
  - segunda saída sem mudar o congelado;
  - gatilho recusando renda em mês congelado;
  - gravação de renda e saída ao mesmo tempo;
  - 10 membros e 24 meses em até 1 s, contando as instruções (NFR1.23, NFR9.28, NFR10.15).
- [x] `tests/integration/u6/constraints.test.ts`: restrições das tabelas novas e de `split_mode`.
- [x] Rodar `npx vitest run --project integration tests/integration/u6/rls.test.ts tests/integration/u6/functions.test.ts tests/integration/u6/freeze.test.ts tests/integration/u6/constraints.test.ts`.

### Step 5 — SharedKernel e regras

- [x] `src/shared-kernel/money.ts`: `splitProportionally(totalCents, incomes)` com `BigInt`, a sobra centavo a centavo na maior proporção e, no empate, no `reportedAt` mais antigo; proporção em centésimos de ponto percentual (BR20.8).
- [x] `src/income-split/domain/`: validação da renda (BR20.3), sugestão (BR20.4), visibilidade e aviso de 2 membros (BR20.5), consentimento (BR20.6), estado do mês com a precedência de BR20.10, texto do congelado (BR20.9).
- [x] Testes de unidade, com teste de propriedade das cotas: os exemplos de AC5.4.1, AC5.4.2 e AC FR8.5b, total zero e o valor máximo (NFR9.25, NFR5.4).
- [x] Rodar `npx vitest run --project unit src/shared-kernel src/income-split/domain`.

### Step 6 — Repositórios

- [x] `src/income-split/infrastructure/`: rendas, preferências e as chamadas a `app.month_split`, `app.freeze_split_on_exit`, `app.withdraw_income_consent` e `app.delete_organizer_income_split`.
- [x] `src/ledger/infrastructure/`: gravar e ler `split_mode` nos lançamentos, nas séries e nas compras; a soma de despesas `split` do mês.

### Step 7 — Testes dos repositórios

- [x] `tests/integration/u6/repositories.test.ts`: salvar a renda duas vezes sem duplicar (NFR9.27); a Divisão com 10 membros e 10.000 lançamentos em até 400 ms; a renda em até 300 ms; o plano de consulta pelos índices (NFR1.21, NFR1.22, NFR10.14).
- [x] Rodar `npx vitest run --project integration tests/integration/u6/repositories.test.ts`.

### Step 8 — Casos de uso

- [x] `src/income-split/application/`:
  - informar e alterar a renda, com o aviso de mês passado (BR20.11);
  - escolher a visibilidade e retirar o consentimento;
  - ler a Divisão;
  - a faixa de renda pendente (BR20.10).
- [x] `src/income-split/application/on-membership-ended.ts` e `on-organizer-deleted.ts`. Em `src/platform/events/registry.ts`, os assinantes "IncomeSplit (U6)" de `MembershipEnded` e de `OrganizerDeleted` (depois do Ledger), com `UNITS_WITH_SUBSCRIBERS` incluindo `U6` (BR20.13).
- [x] `src/ledger/`:
  - `split_mode` no registro, na edição, nas séries e nas parcelas, com "dividida" por padrão em compartilhado com 2 ou mais membros ativos (BR20.7);
  - `TransactionViewV1.splitMode` preenchido;
  - `getSplitExpensesTotal` de verdade.
- [x] `src/platform/log/logger.ts`: ajuste 5.
- [x] `src/testing/in-memory.ts`: repositórios em memória de rendas, preferências e congelados.

### Step 9 — Testes dos casos de uso

- [x] Testes de unidade de cada caso de uso, com não membro, organizador de 1 membro e Pessoal.
- [x] `on-membership-ended.test.ts` e `on-organizer-deleted.test.ts`, e os ajustes em `bus.test.ts`, `catalog.test.ts` e `logger.test.ts`. O teste do registrador confere cada código com o próprio nome.
- [x] `tests/integration/u6/events.test.ts`: sair, remover e excluir a conta pelos mecanismos da U3, com os meses congelados e as rendas apagadas; `OrganizerDeleted` apaga tudo; repetir não faz nada (NFR9.26).
- [x] Rodar `npx vitest run --project unit src/income-split src/ledger src/platform` e `npx vitest run --project integration tests/integration/u6/events.test.ts`.

### Step 10 — Servidor

- [x] Composição em `src/app/_server/income-split-use-cases.ts`.
- [x] Ações do servidor (renda, visibilidade, retirada do consentimento e marca), com validação por esquema, registro e métrica (NFR13.13, NFR14.7).
- [x] Página `src/app/(app)/divisao/` com o mês na URL, como a U5.

### Step 11 — Testes do servidor

- [x] `tests/integration/u6/server.test.ts`:
  - outra origem em cada ação;
  - sessão e entrada inválida;
  - varredura de todas as respostas da Divisão e da lista em busca do valor da renda escondida (NFR7.13);
  - registros e métricas sem dados (NFR7.14).
- [x] Rodar `npx vitest run --project integration tests/integration/u6/server.test.ts`.

### Step 12 — Telas

- [x] `src/ui-kit/IncomeDialog/`:
  - valor sugerido;
  - visibilidade em botões de rádio;
  - aviso de 2 membros;
  - caixa de consentimento;
  - aviso de mês passado;
  - "Salvar" desabilitado com R$ 0,00;
  - "Tentar de novo".
- [x] `src/ui-kit/SplitPanel/`: os quatro estados do mês na ordem de BR20.10, linha por membro e texto do congelado.
- [x] Faixa de renda pendente no organizador (BR20.10).
- [x] Seção "Dividida / Individual" em T4 e T6, e a marca na lista (BR20.7).
- [x] "Parar de usar minha renda" com confirmação (F6).
- [x] `data-testid` em todos os controles.

### Step 13 — Testes das telas e ponta a ponta

- [x] Testes de componente do IncomeDialog, do SplitPanel, da faixa e da seção.
- [x] `e2e/u6/income.spec.ts`: AC5.1.1–AC5.1.4, AC5.2.1 e AC5.2.2.
- [x] `e2e/u6/split.spec.ts`: AC5.3.1, AC5.3.2, AC5.4.1, AC5.4.2, AC5.5.1, AC5.5.2, AC5.6.1, AC5.6.2 e a marca na lista (AC3.4.2).
- [x] `e2e/u6/leave.spec.ts`: um membro sai, e o mês fechado aparece congelado para quem ficou.
- [x] `e2e/u6/a11y-keyboard.spec.ts`: axe sem violação AA; informar a renda e marcar uma despesa como individual só com o teclado (NFR8.6).
- [x] Rodar os testes de componente e `npx playwright test e2e/u6`. Conferir que `e2e/u1/minimal-path.spec.ts` e `e2e/u4/record.spec.ts` continuam verdes (NFR2.5).

### Step 14 — Configuração e documentação de operação

- [x] `docs/operacao/observabilidade.md`: os códigos novos e a consulta da métrica de sucesso, rodada pelo dono do banco (NFR13.14).
- [ ] Rodar `npm run verify` inteiro e conferir que os testes da U1 à U5 continuam verdes e o piso de 80% se mantém (NFR11.9).

### Step 15 — Documentação e rastreabilidade

- [x] `code-summary.md`, `traceability.json` e `source-manifest.json`.

## Fora deste plano

- Notificação fora do produto.
- Acertos ou pagamentos entre membros.
- A exclusão da conta pela tela (U7); a U6 só reage aos eventos.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.",
  "scope": "mvp",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "Tratamos testes como entrega de cada Bolt: nenhuma parte é dada como pronta sem os seus testes.\n\n- **Methodology**: test-after\n- **Methodology evidence**: você escolheu escrever os testes depois de implementar cada parte, testando em seguida (Q5, opção A), em vez de TDD ou de uma cadência mista para as regras de acesso.\n- **Ordering**: Implementamos cada camada testável aplicável e, logo em seguida, escrevemos e rodamos os testes dessa camada antes de passar à próxima.\n- **Cobertura**: piso de 80% de cobertura de linhas; o CI roda os testes e bloqueia o merge quando a cobertura fica abaixo disso (Q6). O piso não pode ser reduzido para fazer uma etapa passar.\n- **Estratégia de testes**: `Standard` (definida no estado da intenção); ela define volume e tipos de testes, e o piso de cobertura se soma a ela.\n- Os testes rodam no CI em todo pull request para `develop` e para `main`; falha bloqueia o merge."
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
  "input_sha256": "sha256:12cf4f2fabeb377efd2d8d2258270351f6c975c791a704c65070b41a1b2f3102",
  "contract_sha256": "sha256:2f74a3133f22e1a1dc327aab3a0fc6b17e6c0cea5db1de02f4cc4be2ea3a353a"
}
```
