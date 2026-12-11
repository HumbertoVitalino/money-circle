# Plano de Código — U4 Registro completo, recorrentes, cartões e parcelados (`u4-ledger`)

## Summary

- Builds: receita, data, descrição e organizador no registro; desfazer; editar e excluir (T6); recorrentes com "garantir o mês", "só este mês", "este e os próximos" e encerrar (T11); cartões (T9); parcelados de 2 a 24 vezes com prévia; as portas `ensureMonth`, totais, 6 meses, exportação e despesas divididas; as reações a `OrganizerDeleted` e `AccountDeleted`.
- Touches: `src/shared-kernel/`, `src/ledger/`, `src/account/`, `src/platform/` (esquema, eventos, registrador), `src/ui-kit/` (QuickAdd, TransactionRow, registros da U4), `src/app/` (início, `/lancamentos/[id]`, `/perfil/cartoes`, `/perfil/recorrentes`), duas migrações, `docs/operacao/observabilidade.md`, `tests/integration/u4/` e `e2e/u4/`.
- Tests: cerca de 120 testes: cerca de 50 de unidade, 18 de componentes e telas, 45 de integração contra o Supabase local e 7 de ponta a ponta.

## Entradas

- Desenho funcional: `construction/u4-ledger/functional-design/` (`entities.md`, `rules.md` BR14.1–BR18.3, `functional-spec.md` F1–F7).
- NFR: `construction/u4-ledger/nfr-requirements/` e `nfr-design/`, com `security-design.md` como fonte das políticas e das funções restritas, `scalability-design.md` como fonte dos índices e `reliability-design.md` como fonte da idempotência.
- Infraestrutura: nenhuma nova (`logical-components.md`); a U4 não tem Infrastructure Design próprio.
- Contratos: `inception/contract-design/contract-summary.md` (`LedgerPortV1`, `AccountPortV1`, contrato 5 e contrato 8).
- Unidade e requisitos: `inception/units-generation/unit-of-work.md` e `inception/requirements-analysis/requirements.md` (FR2, FR4, FR5, FR6.4, FR6.6, FR7.1, FR9.1, FR9.2).

## Como ler

- **Ordem:** os passos seguem o Testing Contract (test-after): implementar a camada e, logo depois, escrever e rodar os testes dela.
- **Nomes:** código em inglês; textos da interface em português.
- **Dependências novas:** nenhuma (`tech-stack-decisions.md`).
- **Dinheiro:** sempre inteiros de centavos, no TypeScript e no SQL; nada de ponto flutuante (regra do projeto, NFR5.2).

## Ajustes ao desenho, a partir do código atual

1. **Marca de exclusão da conta.** O desenho diz que `app.account_deleting` é igual à própria pessoa, mas a U3 grava o valor `on` e confere a pessoa por `auth.uid()` (`app.delete_sole_organizer_on_account_deletion`). `app.delete_my_cards_on_account_deletion` segue o que a U3 fez: exige a marca `on` e apaga só os cartões de `auth.uid()`.
2. **Categoria apagada antes da U4.** Categories apaga as categorias antes do Ledger, adiando só a chave estrangeira de categoria de `transaction`. As chaves de categoria de `recurring_series` e `installment_purchase` também nascem `deferrable initially immediate`, e a migração manual recria `app.delete_organizer_categories` para adiar as três. Sem isso, apagar um organizador com séries ou compras falharia na reação de Categories.
3. **Nome do assinante de `AccountDeleted`.** O catálogo chama o assinante de "Ledger (U4)", mas os cartões são do componente Account (ADR-006). O código fica em `src/account/application/on-account-deleted.ts` e o assinante mantém o nome do catálogo, para o teste do catálogo continuar valendo sem mudar o contrato.
4. **Códigos do registrador.** A expressão de rotas de `src/platform/log/logger.ts` aceita hoje só `category.`, `organizer.`, `invitation.` e `membership.`. Ela passa a aceitar `transaction.`, `series.`, `installment.`, `card.` e `month.`, para os códigos de NFR13.11.
5. **Hora de criação da série e da compra.** O desfazer de uma série ou de uma compra confere os 10 segundos desde o registro (BR14.4). A hora vem de `created_at` da série e da compra, coluna técnica que serve a essa regra (Step 3).

## Passos

### Step 1 — Estrutura e configuração

- [x] Criar `tests/integration/u4/` e `e2e/u4/`.
- [x] Criar os arquivos de registro da U4 em `src/ui-kit/registrations/u4.ts` (vazio por enquanto) e listá-lo em `src/ui-kit/extension-registry.ts`.

### Step 2 — Conferir o executor de testes

- [x] Rodar `npx vitest run --project unit src/ledger src/account src/shared-kernel` e ver os testes da U1 à U3 verdes antes de mudar o código.

### Step 3 — Banco

- [x] Em `src/platform/db/schema.ts`, declarar e gerar a migração com `npm run db:generate`:
  - **`transaction`:** colunas `recurring_series_id` (BR15.1), `occurrence_month` (BR15.6), `installment_purchase_id` e `installment_number` (BR17.6); `idempotency_key` passa a aceitar vazio só quando a linha é ocorrência ou parcela (BR14.7, NFR9.16); únicos `(recurring_series_id, occurrence_month)` e `(installment_purchase_id, installment_number)`; restrições "série e mês andam juntos", "compra e número andam juntos", "não é ocorrência e parcela ao mesmo tempo" e `installment_number` entre 1 e 24 (`entities.md`, NFR10.9).
  - **`recurring_series` (nova):** `id`, `organizer_id`, `kind`, `amount_cents`, `category_id`, `description`, `day_of_month`, `start_month`, `end_month`, `last_materialized_month`, `author_membership_id`, `idempotency_key` e `created_at` (BR14.4, ajuste 5); chaves estrangeiras compostas para organizador, categoria (adiável, ajuste 2) e autora; restrições de valor, descrição, dia 1 a 31, formato de mês e `end_month > start_month`; único `(author_membership_id, idempotency_key)`; índice `(organizer_id, last_materialized_month)` (BR15.1–BR15.6, NFR10.9).
  - **`installment_purchase` (nova):** `id`, `organizer_id`, `total_amount_cents`, `installment_count`, `card_id` (chave estrangeira `on delete set null`), `purchased_on`, `first_installment_month`, `category_id` (chave composta de despesa, adiável), `description`, `author_membership_id`, `closing_day_used`, `idempotency_key` e `created_at` (BR14.4, ajuste 5); restrições de 2 a 24 parcelas, pelo menos 1 centavo por parcela e dia de fechamento 1 a 31; único `(author_membership_id, idempotency_key)`; índices `(organizer_id)` e `(card_id)` (BR17.1–BR17.7, NFR10.9).
  - **`card` (nova):** `id`, `person_id`, `name`, `closing_day`, `archived_at` e `created_at`; restrições de nome aparado com 1 a 40 caracteres e dia 1 a 31; índice `(person_id)` (BR16.1–BR16.3, NFR3.18).
  - A chave estrangeira de `transaction` para série e compra, compostas com o organizador.
- [x] Escrever à mão a migração `u4_ledger_security`:
  - Row Level Security ligado e forçado nas três tabelas novas (NFR3.17);
  - as políticas e os privilégios por coluna da tabela "Regras de acesso diretas" de `security-design.md`, incluindo apagar por membro ativo em `transaction`, `recurring_series` e `installment_purchase`, e nenhum apagar direto em `card`;
  - as funções restritas `app.ensure_series_month`, `app.write_installments`, `app.delete_organizer_ledger` e `app.delete_my_cards_on_account_deletion`, com `SECURITY DEFINER`, `search_path` vazio e execução só por `authenticated` (NFR3.20–NFR3.22, ajuste 1);
  - a regra de parcelas de BR17.2 e BR17.3 dentro de `app.write_installments`, só com inteiros;
  - `app.ensure_series_month` com `for update` nas séries atrasadas, `generate_series` de meses, dia efetivo (BR15.2), limite de 12 meses à frente (BR15.6), `on conflict do nothing` e avanço de `last_materialized_month`; devolve a contagem gravada;
  - `app.delete_organizer_categories` recriada com o ajuste 2.
- Histórias: US2.2–US2.6, US2.9–US2.13, US3.4, US4.7, US6.2. Regras: BR14.7, BR15.x, BR16.x, BR17.x, BR18.x.

### Step 4 — Testes do banco

- [x] `tests/integration/u4/rls.test.ts`: não membro em `transaction`, `recurring_series` e `installment_purchase`, nas quatro operações, e outra pessoa em `card`; o segundo membro não lê `card` (NFR3.17–NFR3.19).
- [x] `tests/integration/u4/functions.test.ts`: cada função restrita como membro ativo, não membro, outro organizador e sem sessão; inserção direta com autora alheia recusada; limpeza de organizador como dona e como membro; limpeza de cartões com e sem a marca, esvaziando só `card_id` (NFR3.20–NFR3.22).
- [x] `tests/integration/u4/ensure-month.test.ts`: dia 31 em fevereiro, mês já gravado, ocorrência excluída que não volta, mês mais de 12 meses à frente, série parada há 60 meses (72), há 120 meses (132), 30 séries paradas há 5 anos em até 2 s, mês já gravado com 30 séries em até 50 ms e dois pedidos em paralelo (BR15.2, BR15.6, NFR1.13, NFR9.17, NFR10.10).
- [x] `tests/integration/u4/installments.test.ts`: o banco e `splitCents` do SharedKernel dão as mesmas parcelas para R$ 100,00 em 3x, R$ 0,02 em 2x e o valor máximo em 24x; fechamento no dia 31 em meses curtos (BR17.2, BR17.3, NFR5.2).
- [x] `tests/integration/u4/constraints.test.ts`: as restrições novas de `transaction`, `recurring_series`, `installment_purchase` e `card`.
- [x] Rodar `npx vitest run --project integration tests/integration/u4/rls.test.ts tests/integration/u4/functions.test.ts tests/integration/u4/ensure-month.test.ts tests/integration/u4/installments.test.ts tests/integration/u4/constraints.test.ts`.

### Step 5 — SharedKernel

- [x] `src/shared-kernel/month-ref.ts`: dia efetivo no mês, somar meses a um `MonthRef`, intervalo de meses e distância entre meses (BR15.2, BR17.2).
- [x] `src/shared-kernel/money.ts`: `splitCents(total, parts)` com divisão inteira e a sobra na última parte (BR17.3, NFR5.2).
- [x] Testes de unidade das funções novas em `month-ref.test.ts` e `money.test.ts`, com R$ 100,00 em 3x, R$ 0,02 em 2x e o valor máximo em 24x.

### Step 6 — Repositórios

- [x] `src/ledger/infrastructure/transaction-repository.ts`: inserção com descrição, data, tipo e chave; buscar por id; alterar; apagar; somas por tipo do mês, por categoria e por mês; leitura para exportação com as marcas; leitura do mês com `recurring` e `installment` (BR14.8, BR14.9, NFR1.14, NFR1.15).
- [x] `src/ledger/infrastructure/recurring-series-repository.ts`: inserção idempotente, buscar, listar as ativas do organizador, alterar, encerrar, apagar com as ocorrências e chamar `app.ensure_series_month`.
- [x] `src/ledger/infrastructure/installment-purchase-repository.ts`: inserção idempotente, buscar com as parcelas, alterar, apagar e chamar `app.write_installments`.
- [x] `src/ledger/infrastructure/ledger-cleanup.ts`: chamar `app.delete_organizer_ledger`.
- [x] `src/account/infrastructure/card-repository.ts`: criar, listar os da pessoa, renomear, mudar o fechamento, arquivar, restaurar, buscar o fechamento e chamar `app.delete_my_cards_on_account_deletion`.

### Step 7 — Testes dos repositórios

- [x] `tests/integration/u4/repositories.test.ts`: reenvio de avulso, série e compra em 24x com a mesma chave e com dados diferentes (NFR9.16); apagar uma compra não deixa parcela solta (NFR9.18); totais do mês em até 100 ms e 6 meses em até 300 ms com 10.000 lançamentos; lista do mês com as marcas em até 300 ms; plano de consulta com os índices depois de `VACUUM ANALYZE` (NFR1.14, NFR1.15, NFR10.9).
- [x] `tests/integration/u4/cards.test.ts`: o nome do cartão só volta para a dona; arquivado sai da lista ativa e continua ligado às compras (BR16.2, BR16.3, NFR3.18).
- [x] Rodar `npx vitest run --project integration tests/integration/u4/repositories.test.ts tests/integration/u4/cards.test.ts`.

### Step 8 — Regras e casos de uso

- [x] `src/ledger/domain/transaction-rules.ts`: tipo (BR14.1), data até 12 meses à frente e início de recorrente até 12 meses atrás (BR14.2), descrição aparada até 140 sem quebras (BR14.3), prazo de desfazer (BR14.4), comparação de reenvio com os campos novos (BR14.7).
- [x] `src/ledger/domain/recurring-rules.ts`: criar a série a partir do lançamento (BR15.1), "só este mês" (BR15.3), "este e os próximos" (BR15.4), encerrar (BR15.5) e excluir com alcance (BR15.7).
- [x] `src/ledger/domain/installment-rules.ts`: validação (BR17.1), mês da primeira parcela (BR17.2), valores (BR17.3) e o texto da prévia (BR17.4).
- [x] `src/account/domain/card.ts`: nome e dia de fechamento (BR16.1).
- [x] `src/ledger/application/record-transaction.ts`: registro completo, avulso, recorrente ou parcelado, numa só transação, atualizando o último organizador usado (BR14.1, BR14.2, BR14.7, BR15.1, BR17.1, NFR9.18).
- [x] `src/ledger/application/undo-transaction.ts` (BR14.4, NFR9.19), `edit-transaction.ts` (BR14.5, BR15.3, BR15.4, BR17.6), `delete-transaction.ts` (BR14.6, BR15.7, BR17.7) e `manage-recurring.ts` (lista e encerrar, F5, BR15.5).
- [x] `src/ledger/application/ledger-port.ts`: `ensureMonth`, `getMonthTotals`, `getMonthExpensesByCategory`, `getMonthlyTotals`, `listTransactionsForExport` (garantindo o mês atual de cada organizador, BR15.8) e `getSplitExpensesTotal` sempre 0; `listMonthTransactions` com as marcas. `month.ensure` registra a contagem e avisa acima de 500.
- [x] `src/ledger/contracts/ledger-port.v1.ts`: só os comentários de quem oferece cada operação; a forma do contrato não muda.
- [x] `src/account/application/account-port.ts`: `listMyCards` (só ativos) e `getCardClosingDay`; `src/account/application/manage-cards.ts`: criar, renomear, mudar o fechamento, arquivar e restaurar (F6).
- [x] `src/ledger/application/on-organizer-deleted.ts` e `src/account/application/on-account-deleted.ts`; em `src/platform/events/registry.ts`, os assinantes "Ledger (U4)" de `OrganizerDeleted` (depois de Categories) e de `AccountDeleted` (depois de Organizers), com `UNITS_WITH_SUBSCRIBERS` incluindo `U4` (BR18.1, BR18.2, ajuste 3).
- [x] `src/testing/in-memory.ts`: repositórios em memória de séries, compras e cartões.

### Step 9 — Testes das regras e dos casos de uso

- [x] Testes de unidade de cada regra: `transaction-rules.test.ts`, `recurring-rules.test.ts`, `installment-rules.test.ts` e `card.test.ts`, com a prévia "3 parcelas de R$ 33,33 (a última R$ 33,34), de nov/2026 a jan/2027".
- [x] Testes de unidade de cada caso de uso, com não membro em cada um: `record-transaction.test.ts`, `undo-transaction.test.ts` (prazo e desfazer duas vezes), `edit-transaction.test.ts`, `delete-transaction.test.ts`, `manage-recurring.test.ts`, `ledger-port.test.ts`, `account-port.test.ts` e `manage-cards.test.ts`.
- [x] `src/ledger/application/on-organizer-deleted.test.ts`, `src/account/application/on-account-deleted.test.ts` e ajustes em `bus.test.ts` e `catalog.test.ts`.
- [x] `tests/integration/u4/events.test.ts`: publica `OrganizerDeleted` e `AccountDeleted` pelo mecanismo da U1 e confere tudo apagado, cartões apagados, compras em compartilhados sem cartão e totais iguais; repetir não faz nada; apagar um organizador com 5.000 lançamentos, 30 séries, 50 compras e 10 membros em até 5 s (BR18.1, BR18.2, NFR1.16, NFR9.21).
- [x] `tests/integration/u4/atomic.test.ts`: falha forçada no meio de registrar e editar uma compra e de "este e os próximos" não deixa parcela solta nem série pela metade (NFR9.18).
- [x] Rodar `npx vitest run --project unit src/ledger src/account src/shared-kernel src/platform/events` e `npx vitest run --project integration tests/integration/u4/events.test.ts tests/integration/u4/atomic.test.ts`.

### Step 10 — Servidor

- [x] Composição dos casos de uso em `src/app/_server/use-cases.ts` e `src/app/_server/ledger-use-cases.ts`.
- [x] Ações do servidor de registrar, desfazer, editar, excluir, encerrar série e dos cartões, com validação de entrada por esquema, registro e métrica com os códigos de NFR13.11; o `proxy` já confere a origem (NFR13.11, NFR14.5).
- [x] `src/platform/log/logger.ts`: ajuste 4.
- [x] Carregamento do início garantindo o mês antes da lista (BR14.8, F4); páginas `/lancamentos/[id]`, `/perfil/cartoes` e `/perfil/recorrentes`, com identificadores opacos nas URLs (NFR7.10).

### Step 11 — Testes do servidor

- [x] `tests/integration/u4/server.test.ts`: outra origem em cada ação nova, sessão, entrada inválida, e registros e métricas sem nome de cartão, descrição, valor ou identificador (NFR7.10, NFR13.11, NFR14.5).
- [x] Testes de unidade dos manipuladores das ações e de `logger.test.ts` com os códigos novos.
- [x] Rodar `npx vitest run --project integration tests/integration/u4/server.test.ts` e os testes de unidade dos manipuladores.

### Step 12 — Telas

- [x] `src/ui-kit/QuickAdd/QuickAdd.tsx` (T4): "Saída" e "Entrada", a linha "Hoje · Casa" com data e organizador, "Mais opções" recolhido com descrição e contador anunciado, "Repetir todo mês" e "Parcelar no cartão", a prévia como região viva, o cadastro de cartão por cima, "Salvando…", "Tentar de novo" e o aviso com "Desfazer" por 5 segundos (BR14.1–BR14.4, BR14.7, BR17.4, BR17.5, NFR2.4, NFR8.4).
- [x] `src/ui-kit/TransactionRow/TransactionRow.tsx` e `src/ui-kit/registrations/u4.ts` (T5): as marcas "recorrente" e "n/N" e as seções do formulário de `TransactionFormSectionV1` (BR14.8).
- [x] Edição em `/lancamentos/[id]` (T6): avulso, ocorrência com "só este mês" e "este e os próximos", parcela abrindo a compra inteira, exclusão com ConfirmDialog e "Descartar alterações?" (BR14.5, BR14.6, BR15.3, BR15.4, BR15.7, BR17.6, BR17.7).
- [x] Cartões em `/perfil/cartoes` (T9) e recorrentes em `/perfil/recorrentes` (T11); itens "Cartões" e "Lançamentos recorrentes" no Perfil (F5, F6).
- [x] Os formulários de edição e de cartão guardam o que foi digitado até o sucesso (NFR9.20); diálogos devolvem o foco ao fechar; `data-testid` em todos os controles (NFR8.4).

### Step 13 — Testes das telas e ponta a ponta

- [x] Testes de componente de `QuickAdd.test.tsx`, `TransactionRow.test.tsx`, da edição, dos cartões e dos recorrentes.
- [x] `e2e/u4/record.spec.ts`: receita, data, organizador (segundo organizador criado direto nas tabelas da U1), descrição e desfazer.
- [x] `e2e/u4/recurring.spec.ts`: repetir todo mês, ver no mês seguinte, editar "este e os próximos" e encerrar.
- [x] `e2e/u4/installments.spec.ts`: cadastrar cartão por cima, parcelar com prévia, ver "n/N", editar e excluir a compra.
- [x] `e2e/u4/failure.spec.ts`: rede cortada ao salvar a edição e o cartão mantém o que foi digitado (NFR9.20).
- [x] `e2e/u4/a11y-keyboard.spec.ts`: axe sem violação AA em T4, T6, T9 e T11; registrar um parcelado e editar um recorrente só com o teclado (NFR8.4).
- [x] Rodar os testes de componente e `npx playwright test e2e/u4`; conferir que `e2e/u1/minimal-path.spec.ts` e `e2e/u3/switch.spec.ts` continuam verdes (NFR2.4).

### Step 14 — Configuração e documentação de operação

- [x] Atualizar `docs/operacao/observabilidade.md` com os códigos novos e a busca de avisos de `month.ensure` acima de 500 ocorrências.
- [x] Rodar `npm run verify` inteiro e conferir que os testes da U1 à U3 continuam verdes e o piso de 80% se mantém (NFR11.7).

### Step 15 — Documentação e rastreabilidade

- [x] `code-summary.md`, `traceability.json` e `source-manifest.json`.

## Fora deste plano

- A marca e a escolha "Dividida / Individual" (U6); `getSplitExpensesTotal` devolve 0 até lá.
- O resumo, os 6 meses e a exportação pela tela (U5).
- O vencimento da fatura e qualquer controle de fatura.
- A exclusão da conta pela tela (U7); a U4 só reage ao evento.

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
