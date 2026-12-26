# Plano de Código — U5 Resumo do mês e exportação (`u5-monthly-overview`)

## Summary

- Builds: o BalanceCard no início, a aba Resumo (saldo, gastos por categoria com percentuais exatos e os últimos 6 meses com tabela), a navegação de meses compartilhada, o saldo do mês no seletor e a exportação CSV de todos os organizadores da pessoa.
- Touches: `src/monthly-overview/` (novo), `src/ledger/` (duas leituras novas na porta), `src/platform/log/logger.ts`, `src/ui-kit/` (BalanceCard, CategoryBars, MonthlyBars, MonthNav, registros da U5), `src/app/` (início, `/resumo`, `POST /perfil/exportar`, seletor, Perfil), `inception/contract-design/contract-summary.md` (as duas operações), `tests/integration/u5/` e `e2e/u5/`.
- Tests: cerca de 75 testes: cerca de 35 de unidade, 12 de componentes e telas, 22 de integração contra o Supabase local e 6 de ponta a ponta.

## Entradas

- Desenho funcional: `construction/u5-monthly-overview/functional-design/` (`entities.md`, `rules.md` BR19.1–BR19.14, `functional-spec.md` F1–F5).
- NFR: `construction/u5-monthly-overview/nfr-requirements/` e `nfr-design/`, com `security-design.md` para a rota de exportação e o CSV, e `logical-components.md` para as leituras novas do Ledger.
- Infraestrutura: nenhuma nova; o Desenho de Infraestrutura não se aplicou a esta unidade.
- Contratos: `inception/contract-design/contract-summary.md` (`LedgerPortV1`, `OrganizersPortV1`, `CategoriesPortV1`, `MonthlyOverviewPortV1` e o contrato 8).
- Unidade e requisitos: `inception/units-generation/unit-of-work.md` e `inception/requirements-analysis/requirements.md` (FR6.7, FR7.1–FR7.6, FR9.1).

## Como ler

- **Ordem:** os passos seguem o Testing Contract (test-after): implementar a camada e, logo depois, escrever e rodar os testes dela.
- **Nomes:** código em inglês; textos da interface em português.
- **Dependências novas:** nenhuma (`tech-stack-decisions.md`).
- **Dinheiro:** sempre inteiros de centavos; percentuais e reais formatados por aritmética inteira (NFR5.3).
- **Dados:** a U5 não cria tabela, coluna nem migração.

## Ajustes ao desenho, a partir das revisões

1. **Exportação sem sessão.** `/perfil` é rota protegida no `proxy`, que redireciona para `/entrar` quem não tem sessão. O teste espera o redirecionamento do `proxy` e, à parte, o 401 do próprio manipulador chamado sem identidade.
2. **Ordem do CSV.** `listTransactionsForExport` devolve por organizador, data, hora do registro e id. A U5 junta as janelas e ordena de forma estável por data, depois pelo nome do organizador em `pt-BR`, depois pelo id do organizador, mantendo a ordem do Ledger dentro de cada organizador.
3. **Tempo da rota.** A rota de exportação declara `maxDuration = 10`; a meta de 8 s (NFR1.20) é medida no teste de integração.
4. **Contrato.** As duas operações novas (`getTransactionMonthRange` e `getMonthTotalsByOrganizer`) entram em `ledger-port.v1.ts`, na lista do `contract-summary.md` (contrato 3, "Quem oferece cada parte") e em todo dublê que implementa a porta.

## Passos

### Step 1 — Estrutura e configuração

- [x] Criar `src/monthly-overview/` (`domain/`, `application/`, `contracts/`), `tests/integration/u5/` e `e2e/u5/`.
- [x] Criar `src/ui-kit/registrations/u5.ts` e listá-lo em `src/ui-kit/extension-registry.ts`: aba "Resumo" (ordem 20, visível sempre) e item de Perfil "Exportar meus dados (CSV)" (ordem 20).

### Step 2 — Conferir o executor de testes

- [x] Rodar `npx vitest run --project unit src/ledger src/shared-kernel` e ver os testes da U1 à U4 verdes antes de mudar o código.

### Step 3 — Leituras novas do Ledger (camada de dados)

- [x] `src/ledger/infrastructure/transaction-repository.ts`: `findMonthRange(organizerIds)` (menor e maior `occurred_on` dos organizadores, pelo índice por organizador e data) e `sumByOrganizer(organizerIds, fromDate, toDate)` (entradas e saídas agrupadas por organizador).
- [x] Nenhuma migração: as duas leituras usam o índice `transaction_organizer_list_idx` da U1.
- Regras: BR19.7, BR19.8. Requisitos: NFR1.19, NFR1.20, NFR10.12, NFR10.13.

### Step 4 — Testes da camada de dados

- [x] `tests/integration/u5/ledger-reads.test.ts`: os dois métodos com lançamentos em 3 organizadores, organizador sem lançamento, e o plano de consulta pelo índice com 10.000 lançamentos depois de `VACUUM ANALYZE`; não membro não vê nada pelas políticas da U1.
- [x] Rodar `npx vitest run --project integration tests/integration/u5/ledger-reads.test.ts`.

### Step 5 — Porta do Ledger e contratos

- [x] `src/ledger/contracts/ledger-port.v1.ts` e `src/ledger/application/ledger-port.ts`: `getTransactionMonthRange(organizerIds)` → `{ first: MonthRef; last: MonthRef } | null` e `getMonthTotalsByOrganizer(organizerIds, month)` → `{ organizerId; incomeCents; expenseCents }[]`; as duas conferem membro ativo de cada id (`NOT_FOUND` se algum não for) e `getMonthTotalsByOrganizer` garante o mês de cada organizador antes de somar (ajuste 4).
- [x] `src/testing/in-memory.ts` e os dublês que implementam a porta.
- [x] `inception/contract-design/contract-summary.md`: as duas operações no contrato 3 (ajuste 4).
- [x] `src/monthly-overview/contracts/monthly-overview-port.v1.ts`: `MonthlyOverviewPortV1` como no contrato 6.

### Step 6 — Testes da porta

- [x] `src/ledger/application/ledger-port.test.ts`: as duas operações, com não membro, lista vazia e mês malformado.
- [x] Rodar `npx vitest run --project unit src/ledger`.

### Step 7 — Regras (domínio)

- [x] `src/monthly-overview/domain/category-shares.ts`: barras por categoria, da maior para a menor e por nome no empate, percentuais inteiros por arredondamento para baixo e a sobra em "Outras" (que aparece com R$ 0,00 quando precisa), ou na maior quando não há "Outras" (BR19.3, BR19.4).
- [x] `src/monthly-overview/domain/month-window.ts`: os 6 meses até o mês escolhido, sem os meses vazios; mês da URL validado e limitado ao mês atual (BR19.5, BR19.6).
- [x] `src/monthly-overview/domain/csv.ts`: cabeçalho, data `dd/mm/aaaa`, tipo, valor em reais de centavos com vírgula e "-" nas saídas, aspas, apóstrofo nas células de texto que começam por `=`, `+`, `-`, `@`, tabulação ou retorno de carro, BOM, `;` e fim de linha `\r\n` (BR19.10, BR19.11).
- [x] `src/monthly-overview/domain/export-order.ts`: ordenação estável do ajuste 2.

### Step 8 — Testes das regras

- [x] `category-shares.test.ts`: 1 categoria, 3 de 1/3 cada, 40 categorias, "Outras" sem gasto, sem "Outras", mês sem gasto (NFR5.3).
- [x] `month-window.test.ts`, `csv.test.ts` (cada caractere perigoso em cada coluna de texto, valor de saída intacto, 1 centavo e o valor máximo, aspas e ponto e vírgula na descrição) e `export-order.test.ts`.
- [x] Rodar `npx vitest run --project unit src/monthly-overview/domain`.

### Step 9 — Casos de uso

- [x] `src/monthly-overview/application/month-overview.ts`: o Resumo do mês numa transação (BR19.1–BR19.5, NFR1.18) e o saldo do início (NFR1.17).
- [x] `src/monthly-overview/application/monthly-overview-port.ts`: `getMonthBalances`, com os ids filtrados por `listMyOrganizers` antes da leitura (BR19.7, NFR3.23).
- [x] `src/monthly-overview/application/export-transactions.ts`: organizadores por `listMyOrganizers`, mês atual garantido, intervalo por `getTransactionMonthRange`, janelas de 60 meses, nomes de categorias e rótulos de autores, texto montado inteiro antes de devolver (BR19.8, BR19.9, BR19.12, NFR9.24, NFR10.12).
- [x] `src/platform/log/logger.ts`: prefixo `overview` aceito (NFR13.12).

### Step 10 — Testes dos casos de uso

- [x] Testes de unidade de cada caso de uso com dublês, inclusive não membro, falha numa janela e organizador que a pessoa deixou.
- [x] Teste de dependências: nenhum arquivo de `src/monthly-overview/` importa `@/income-split` (NFR7.11).
- [x] `logger.test.ts` com os três códigos novos.
- [x] `tests/integration/u5/overview.test.ts`: Resumo e saldos com duas pessoas (NFR3.23), Resumo em até 600 ms e saldos de 20 organizadores em até 300 ms, contando as consultas (NFR1.18, NFR1.19, NFR10.13).
- [x] `tests/integration/u5/export.test.ts`: dois organizadores, organizador deixado, sem renda, 10.000 lançamentos em 10 anos em até 8 s, falha forçada sem arquivo (NFR1.20, NFR3.24, NFR9.24).
- [x] Rodar `npx vitest run --project unit src/monthly-overview src/platform/log` e `npx vitest run --project integration tests/integration/u5`.

### Step 11 — Servidor

- [x] Carregamento do início com o saldo do mês (F1) e da página `/resumo?mes=YYYY-MM` (F2, F3), em `src/app/_server/overview-use-cases.ts`.
- [x] Rota `POST /perfil/exportar` (`src/app/(app)/perfil/exportar/route.ts`) com sessão conferida no manipulador, cabeçalhos de `security-design.md` e `maxDuration = 10` (ajustes 1 e 3, NFR14.6).
- [x] Ação dos saldos do seletor, ligada ao `OrganizerSwitcherBalanceSlotV1` (F4).
- [x] Registro e métrica com `overview.month`, `overview.balances` e `overview.export` (NFR13.12).

### Step 12 — Testes do servidor

- [x] `tests/integration/u5/server.test.ts`: exportação de outra origem (403), sem sessão (redirecionamento do `proxy` e 401 do manipulador), cabeçalhos e nome do arquivo, métricas sem dados pessoais (NFR7.12, NFR14.6).
- [x] Rodar `npx vitest run --project integration tests/integration/u5/server.test.ts`.

### Step 13 — Telas

- [x] `src/ui-kit/BalanceCard/`: saldo, "+ entradas" e "− saídas", sinal visível (BR19.1).
- [x] `src/ui-kit/CategoryBars/` e `src/ui-kit/MonthlyBars/` com "Ver tabela" e o texto "Moradia, R$ 2.000,00, 53%" em cada barra (BR19.3, BR19.13, NFR8.5).
- [x] `src/ui-kit/MonthNav/`: "<" e ">", ">" desabilitada no mês atual, mês na URL, usada pela lista e pelo Resumo (BR19.6).
- [x] Início com o BalanceCard; página `src/app/(app)/resumo/` com estados de carregando, "Sem gastos neste mês." e falha com "Tentar de novo" (F2, NFR9.22).
- [x] Saldo no seletor, opcional, com "−" nos negativos (NFR9.23).
- [x] Item "Exportar meus dados (CSV)" no Perfil, com o formulário que envia ao `POST /perfil/exportar` e a mensagem de falha (F5).
- [x] `data-testid` em todos os controles.

### Step 14 — Testes das telas e ponta a ponta

- [x] Testes de componente do BalanceCard, CategoryBars, MonthlyBars, MonthNav, da página do Resumo e do seletor com saldos falhando.
- [x] `e2e/u5/summary.spec.ts`: AC3.1.1, AC3.1.2 (gasto às 23h30 de 30/11), AC3.2.1, AC3.2.2, AC3.3.1, AC3.3.2.
- [x] `e2e/u5/switcher.spec.ts`: AC4.4.1 com o Pessoal e a Casa.
- [x] `e2e/u5/export.spec.ts`: baixar o arquivo e conferir colunas, organizadores, ausência de renda e a descrição "=SOMA(1)" como texto (AC6.1.1–AC6.1.3).
- [x] `e2e/u5/a11y-keyboard.spec.ts`: axe sem violação AA no Resumo e navegação de meses e "Ver tabela" só com o teclado (NFR8.5).
- [x] `e2e/u5/performance.spec.ts`: início utilizável em até 3 s com rede limitada (AC3.1.3).
- [x] Rodar os testes de componente e `npx playwright test e2e/u5`.

### Step 15 — Configuração e documentação de operação

- [x] Atualizar `docs/operacao/observabilidade.md` com os códigos `overview.*`.
- [x] Rodar `npm run verify` inteiro e conferir que os testes da U1 à U4 continuam verdes e o piso de 80% se mantém (NFR11.8).

### Step 16 — Documentação e rastreabilidade

- [x] `code-summary.md`, `traceability.json` e `source-manifest.json`.

## Fora deste plano

- A renda, as cotas e a aba Divisão (U6).
- Exportar em outros formatos ou escolher período.
- A lista do mês em si (U1) e as marcas (U4).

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
