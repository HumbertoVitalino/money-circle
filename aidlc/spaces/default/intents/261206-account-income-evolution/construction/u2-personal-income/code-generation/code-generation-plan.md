# Plano de código — U2 (ajuste do mês e entrada avulsa)

## Summary

- Builds: o ajuste do valor de uma fonte num mês (inclusive para zero) e o "Voltar ao padrão"; a entrada avulsa, que soma só nas entradas do mês; a Divisão dos meses abertos usando o valor ajustado, com a prontidão de renda zero; e a seção "Entradas do mês" em Perfil > Rendimentos, com o diálogo R4 e o formulário R5
- Touches: `supabase/migrations/` (uma migração nova, que só acrescenta), `src/personal-income/`, `src/income-split/`, `src/shared-kernel/split-proportionally.ts`, `src/platform/db/schema.ts`, `src/platform/log/logger.ts`, `src/ui-kit/` (dois componentes novos), `src/app/(app)/perfil/rendimentos/`, `src/app/_server/`, `src/testing/in-memory.ts`, `tests/integration/u2-income/`, `e2e/u2-income/`, `e2e/homologacao/entrega.spec.ts`, `docs/operacao/` e `inception/contract-design/contract-summary.md`
- Tests: cerca de 45 de unidade e componente, 40 de integração contra o Supabase local, 4 arquivos ponta a ponta com o axe e 1 teste de equivalência TypeScript/SQL

**Entradas:**
- o desenho funcional de U2 (`functional-spec.md`, `entities.md`, `rules.md`, com BR1.1 a BR5.3), incluindo as mudanças de contrato listadas no fim de `rules.md`;
- os requisitos e o desenho não funcionais de U2, incluindo o desvio D-01 de `reliability-design.md`, em que nenhuma função é solta e a prontidão vem da existência da linha;
- `infrastructure-specification.md`, `cicd-pipeline.md` e `monitoring-design.md` de U2, com as observações Minor da revisão: a nota de volta atrás e o p95 conferido à mão em operação;
- `contract-summary` (contratos 1, 11 e 15), `unit-of-work.md` (U2) e `interaction-spec.md` (`MonthIncomeDialog`);
- o Testing Contract do time: test-after, estratégia Standard e piso de 80% de linhas.

**Branch:** `feature/slice-1-core`, a mesma de U1. U2 entra em `develop` no segundo PR da fatia 1, junto com U3 e U4 (`team.md`).

**Rastreabilidade das histórias:** US1.3 (entradas do mês: ajuste e avulsa), US7.1 e US7.2 (a parte de U2 em privacidade e exclusão de conta).

## Passos

### Base

- [x] **Step 1. Contratos.** Atualizar `inception/contract-design/contract-summary.md`:
  - **contrato 1:** sai o `CONFLICT` de `adjustMonth` e da lista de falhas (Q1); entram `saveMonthIncome(month, lines)` e os campos `adjustedCents`, `effectiveCents`, `oneOffs`, `splitIncomeCents` e `totalIncomeCents`;
  - **contrato 11:** entram `app.my_month_split_targets` e a prontidão de BR3.6, e `app.person_month_incomes` passa a somar os ajustes;
  - **contrato 15:** a exclusão também apaga ajustes e avulsas.

  Atualizar o cabeçalho de `src/personal-income/contracts/personal-income-port.v1.ts` do mesmo jeito. (rules.md, "Mudanças de contrato"; R-04 da revisão do desenho funcional)
- [x] **Step 2. Conferir o executor de testes.** Rodar o comando de integração de `unit-test-instructions.md` antes do primeiro teste. Ele sai sem testes encontrados e confirma que o Vitest e o Supabase local estão prontos. Nenhuma mudança de configuração de teste é esperada. Se faltar a inclusão das pastas novas, ajustar só os padrões de arquivo, nunca o piso.

### Banco (camada de dados)

- [x] **Step 3. Migração `supabase/migrations/<horário>_u2_income_adjustments.sql`**, numa transação, sem soltar nenhuma função (D-01):
  1. criar `app.income_source_adjustment`:
     - `source_id uuid not null`, referência a `app.income_source` com `on delete cascade`;
     - `month date not null`, com `check` de primeiro dia do mês;
     - `amount_cents bigint not null`, com `check (amount_cents between 0 and 999999999)`;
     - `updated_at timestamptz not null default now()`;
     - chave primária `(source_id, month)`.

     (entities.md; BR1.1, BR1.3; NFR3.7, NFR1.15)
  2. criar `app.income_one_off`:
     - `id uuid` (chave) e `person_id uuid not null`, com referência ao perfil e sem cascata;
     - `received_on date not null`, com `check (received_on >= '2000-01-01')`;
     - `amount_cents bigint not null`, com `check (amount_cents between 1 and 999999999)`;
     - `description text not null`, com `check` de 1 a 140 caracteres e sem espaços nas pontas;
     - `idempotency_key text not null` e `created_at timestamptz not null default now()`;
     - índice `income_one_off_person_received_idx (person_id, received_on)` e restrição única `(person_id, idempotency_key)`.

     (entities.md; BR2.1 a BR2.4; NFR1.15, NFR3.10)
  3. RLS ligada e forçada nas duas tabelas e privilégios por coluna só para `authenticated`:
     - **ajustes:** `select`, `delete`, `insert (source_id, month, amount_cents)` e `update (amount_cents, updated_at)`;
     - **avulsas:** `select`, `delete` e `insert (person_id, received_on, amount_cents, description, idempotency_key)`, sem `update`.

     Uma política por operação concedida: nos ajustes, por `exists` na fonte de `auth.uid()`; nas avulsas, por `person_id = (select auth.uid())`. (BR4.1; NFR2.8)
  4. `create or replace` de `app.person_month_incomes`, com a mesma assinatura: `left join lateral` do valor padrão em vigor, `left join` do ajuste pela chave e `sum(coalesce(adj.amount_cents, a.amount_cents, 0))`. Os privilégios de U1 continuam. (BR1.5, BR3.1; D-01)
  5. `create or replace` de `app.month_split` e de `app.freeze_split_on_exit`, com a prontidão de BR3.6, exatamente como D-01 descreve:
     - `has_source` pela existência da linha;
     - `no-consent` antes da renda zero;
     - "esperando" com soma zero;
     - nenhum congelamento com soma zero;
     - cotas só com soma maior que zero.

     (BR3.2 a BR3.4, BR3.6; NFR7.8)
  6. `create or replace` de `app.delete_my_income_on_account_deletion`: apagar as avulsas e os ajustes de `auth.uid()` antes dos valores e das fontes, depois da conferência de `app.account_deleting`. (BR4.3; NFR2.11)
  7. criar `app.my_month_split_targets(p_month date) returns table (organizer_id uuid, organizer_name text, frozen boolean)`:
     - `plpgsql`, `stable`, `security definer` e `set search_path = ''`;
     - sem `auth.uid()`, recusa com 42501;
     - uma consulta com: vínculo ativo do chamador; `kind = 'shared'`; organizador criado até o mês; `consent_accepted_at is not null`; e um `exists` em `app.split_snapshot` com o mês em `YYYY-MM`;
     - `revoke all from public, anon` e `grant execute to authenticated`.

     (BR3.5; NFR2.9, NFR1.17)
- [x] **Step 4. Esquema Drizzle.** Em `src/platform/db/schema.ts`, acrescentar `incomeSourceAdjustment` e `incomeOneOff` com os mesmos nomes, checks e índices do Step 3, e gerar e conferir o snapshot de `supabase/migrations/meta`, como em U1.
- [x] **Step 5. Testes do banco (depois dos Steps 3 e 4).** Em `tests/integration/u2-income/`:
  - `rls.test.ts`: as operações concedidas nas duas tabelas como a própria pessoa, como outro membro e como não membro; um ajuste na fonte de outra pessoa recusado; `update` de avulsa sem privilégio; o catálogo de RLS forçada em todo o esquema `app` (AC7.1.1, AC7.1.2; NFR2.8, NFR2.13);
  - `privileges.test.ts`: nenhum papel executa `app.person_month_incomes`; `my_month_split_targets` só por `authenticated`; as assinaturas de `month_split`, `freeze_split_on_exit` e `delete_my_income_on_account_deletion` são as de U1 (NFR2.9, NFR2.10, NFR10.4);
  - `month-split.test.ts`, os cenários de D-01:
    - ajuste recalcula o mês aberto (AC1.3.6);
    - mês congelado não muda (AC1.3.7, AC1.3.8);
    - um membro em zero fica com 0% e cota zero, e as cotas somam o total;
    - todos em zero ficam "esperando", com `no-income`;
    - zero sem consentimento dá `no-consent`;
    - sem fonte vigente dá `no-income`;
    - a resposta de um membro com 0% tem a mesma forma (NFR7.8);
  - `freeze.test.ts`: o congelamento usa o ajuste; um mês com um membro em zero congela; um mês com soma zero não congela (BR3.4, BR3.6; NFR1.16);
  - `targets.test.ts`: `my_month_split_targets` sem sessão (42501); de fora ficam o organizador sem consentimento, o organizador de que a pessoa saiu, o organizador criado depois do mês e o organizador pessoal; `frozen` certo; nenhuma renda ou id de outro membro na resposta (BR3.5; NFR2.9);
  - `migration.test.ts`:
    - a migração aplicada sobre dados de U1 (fontes, valores, consentimentos, gastos e meses congelados) mantém tudo, e os testes de U1 continuam passando;
    - a migração aplicada do zero;
    - toda fonte tem valor no mês de início (NFR10.4; R-02 do desenho não funcional);
  - `events.test.ts`: a exclusão de conta apaga ajustes e avulsas e mantém os de outra pessoa; com falha forçada, nada muda (AC7.2.1, AC7.2.3; NFR2.11, NFR3.11).

  Rodar o comando de integração de U2.

### Acesso a dados

- [x] **Step 6. Repositório de PersonalIncome.** Em `src/personal-income/infrastructure/income-source-repository.ts`:
  - **ajustes:** `adjustmentsOf(month)`, `upsertAdjustments(month, lines)` (um `insert ... select from unnest(...) on conflict (source_id, month) do update`) e `deleteAdjustments(month, sourceIds)` (um `delete`);
  - **avulsas:** `oneOffsOf(month)`, pelo intervalo do mês; `insertOneOff(input)`, com `on conflict (person_id, idempotency_key) do nothing returning *` e um `select` pela chave quando não volta linha; `deleteOneOff(id)`, com `returning id`;
  - **totais:** `oneOffTotals(from, to)`, agrupando por `date_trunc('month', received_on)`;
  - `buildMonthTotalsQuery` com o ajuste, por `left join` e `coalesce`;
  - `setEnd` apaga os ajustes depois do novo fim, na mesma transação e depois da trava.

  As escritas de ajuste tomam a trava uma vez, pelo chamador. Tudo passa pela transação da pessoa. (BR1.3, BR1.4, BR1.10, BR2.4, BR2.6; NFR1.10 a NFR1.12, NFR3.10, NFR3.12)
- [x] **Step 7. Repositório do IncomeSplit.** Em `src/income-split/infrastructure/split-repository.ts`, `monthTargets(month)` chama `app.my_month_split_targets` e devolve só nome e `frozen`. (BR3.5)
- [x] **Step 8. Testes dos repositórios (depois dos Steps 6 e 7).**
  - `tests/integration/u2-income/repositories.test.ts`: cada operação nova; ajustar de novo substitui; desfazer sem ajuste não falha; a soma do mês com ajuste, com ajuste zero e com fonte encerrada; o encerramento apagando os ajustes depois do fim; a avulsa repetida pela chave; os totais por mês com avulsas.
  - `concurrency.test.ts`: um salvar de três linhas em paralelo com um congelamento, com as cotas batendo com um dos dois estados (NFR3.9); duas avulsas com a mesma chave em paralelo dando uma linha (NFR3.10).

  Rodar.

### Regras de negócio

- [x] **Step 9. Domínio de PersonalIncome.** Em `src/personal-income/domain/income-source.ts`:
  - `validateAdjustment` (BR1.1, BR1.2);
  - `effectiveCents` (BR1.5);
  - a decisão de "valor igual ao padrão volta ao padrão" (BR1.9);
  - a validação de um salvar em lote, que devolve o índice da primeira linha inválida (BR1.8);
  - `monthIncome` com `splitIncomeCents` e `totalIncomeCents` (BR2.6).

  Em `src/personal-income/domain/one-off.ts`, `validateOneOff` para a data, o valor e a descrição (BR2.1 a BR2.3). Funções puras que devolvem `Result`.
- [x] **Step 10. Domínio do IncomeSplit.** Em `src/income-split/domain/month-split.ts`, a prontidão de BR3.6: pronto com fonte vigente e consentimento; "esperando" com soma zero; `no-consent` antes da renda zero. Em `src/shared-kernel/split-proportionally.ts`, conferir que renda zero dá cota zero e que a sobra nunca vai para quem tem renda zero (D-01). (BR3.6)
- [x] **Step 11. Testes do domínio (depois dos Steps 9 e 10).** Unidade com Vitest:
  - `src/personal-income/domain/*.test.ts`:
    - limites do ajuste (0, 1, 999.999.999 e 1.000.000.000);
    - meses antes do início, depois do fim e futuros;
    - `effectiveCents` com e sem ajuste;
    - valor igual ao padrão;
    - linha inválida no lote;
    - limites da avulsa (data 1999-12-31, 2000-01-01, hoje e amanhã; descrição vazia, com 140 e com 141 caracteres);
    - o total com avulsas.

    (AC1.3.1 a AC1.3.3, AC1.3.5)
  - `month-split.test.ts` e `split-proportionally.test.ts`: renda zero, soma zero e as sobras, com cenários aleatórios de semente fixa.

  Rodar.

### Casos de uso e portas

- [x] **Step 12. Porta e casos de uso de PersonalIncome.** Em `personal-income-port.v1.ts`, entram:
  - `saveMonthIncome(month, lines)`, `adjustMonth`, `clearAdjustment`, `addOneOff` e `removeOneOff`;
  - `MonthIncomeLineV1` com `adjustedCents` e `effectiveCents`;
  - `MonthIncomeV1` com `oneOffs`, `splitIncomeCents` e `totalIncomeCents`.

  Em `src/personal-income/application/personal-income-port.ts`:
  - `saveMonthIncome` valida tudo antes e toma `lockMine()` uma vez;
  - `adjustMonth` e `clearAdjustment` são o salvar de uma linha;
  - `getMonthIncome` junta fontes, ajustes e avulsas;
  - `getMonthlyIncomeTotals` soma as avulsas.

  NOT_FOUND quando a fonte ou a avulsa não é da pessoa. (US1.3; BR1.1 a BR2.6; NFR1.18, NFR3.8)
- [x] **Step 13. Leitura das Divisões afetadas.** Em `src/income-split/application/read-split.ts`, `affectedSplits(month)` pelo repositório do Step 7, com a lista que R4 recebe. (BR3.5)
- [x] **Step 14. Registrador.** Em `src/platform/log/logger.ts`, acrescentar `income_one_off` aos prefixos de `ROUTE` e atualizar o comentário. (NFR7.9)
- [x] **Step 15. Dublês em memória.** Em `src/testing/in-memory.ts`:
  - mapas de ajustes (chave `fonte|mês`) e de avulsas, com a chave única;
  - a soma do mês com ajuste;
  - a prontidão de BR3.6 no dublê da Divisão;
  - o congelamento sem soma zero;
  - `my_month_split_targets`;
  - a limpeza dos ajustes no encerramento.

  (NFR8.5)
- [x] **Step 16. Testes dos casos de uso, da plataforma e do desempenho (depois dos Steps 12 a 15).**
  - `src/personal-income/application/*.test.ts` com os dublês: cada operação, o lote inválido sem gravar nada, o NOT_FOUND de outra pessoa, a avulsa repetida e a reação a `AccountDeleted`.
  - `src/income-split/application/read-split.test.ts`: `affectedSplits`.
  - `src/platform/log/logger.test.ts`: os quatro códigos saem como estão, nunca `unknown`, e sem valor, mês ou descrição (NFR7.9, NFR7.10).
  - `tests/integration/u2-income/equivalence.test.ts`: a soma do mês e a prontidão do domínio contra `app.person_month_incomes` e `app.month_split`, em cenários com ajuste, ajuste zero, fonte encerrada e avulsas (que não entram) (NFR8.6).
  - `tests/integration/u2-income/logs.test.ts`: as quatro ações registram só código e resultado (AC7.1.4; NFR7.10).
  - `tests/integration/u2-income/plans.test.ts`:
    - o volume de referência mais 1.000 outras pessoas, com `VACUUM ANALYZE`;
    - nenhuma `Seq Scan` nas tabelas novas;
    - a leitura das avulsas por intervalo de índice.

    (NFR1.15, NFR1.12)
  - `tests/integration/u2-income/performance.test.ts`:
    - 10 aquecimentos e 100 medidas para abrir R4, o salvar com 20 linhas, `addOneOff`, `removeOneOff`, os totais de 12 meses, `month_split` com ajustes e o congelamento com ajustes;
    - contagem de instruções e travas por `pg_stat_statements` (NFR1.16 a NFR1.18).

    (NFR1.10 a NFR1.14)

  Rodar.

### Ações do servidor

- [x] **Step 17. Handlers e ações.** Em `src/app/(app)/perfil/rendimentos/income-source-handlers.ts`, pelo `handle(route, schema, run)` de U1, que passa por `guarded`:
  - `handleSaveMonthIncome` (`income_source.adjust`);
  - `handleClearAdjustment` (`income_source.clear_adjustment`);
  - `handleAddOneOff` (`income_one_off.add`);
  - `handleRemoveOneOff` (`income_one_off.remove`).

  Os esquemas `zod` limitam o tamanho e o tipo. Ligar as ações em `actions.ts` e os casos de uso em `src/app/_server/personal-income-use-cases.ts`. A carga da página lê o mês de `?mes=AAAA-MM`, que nunca pode ser futuro nem anterior a 2000-01. Os textos ficam em `messages.ts`. (US1.3; BR4.2, BR5.1; NFR2.12, NFR7.7, NFR7.9)
- [x] **Step 18. Testes das ações (depois do Step 17).**
  - `income-source-handlers.test.ts` com os dublês: sucesso, VALIDATION com a linha, NOT_FOUND, outra origem recusada e erro inesperado.
  - `tests/integration/u2-income/server.test.ts`: outra origem em cada ação nova, contra o Supabase local.

  Rodar.

### Telas

- [x] **Step 19. Seção "Entradas do mês", R4 e R5.** Componentes novos:
  - **`src/ui-kit/MonthIncomeDialog/`:**
    - os estados de `interaction-spec.md`: default, adjusted, recalc-warning, frozen-note, empty, loading e error;
    - o aviso de 0% de BR5.3;
    - "Voltar ao padrão";
    - a lista de avulsas com [Excluir] e confirmação;
    - [+ Entrada avulsa];
    - os avisos num `<ul>` ligado ao Salvar por `aria-describedby`;
    - o mesmo padrão de `Dialog` de `IncomeSourceForm`: folha de baixo no celular, centralizado a partir de 768 px.
  - **`src/ui-kit/OneOffIncomeForm/` (R5):** data, valor (com `AmountField`) e descrição, com a chave gerada uma vez por abertura.

  Em `IncomeSourcesScreen.tsx` de `src/app/(app)/perfil/rendimentos/`, a seção "Entradas do mês" com `MonthNav`, sem mês futuro, e [Abrir]. `data-testid` em todo elemento interativo. (US1.3, AC1.3.1 a AC1.3.5; BR5.1 a BR5.3; NFR6.2, NFR3.13)
- [x] **Step 20. Testes das telas (depois do Step 19).**
  - Componentes (Vitest e Testing Library): `MonthIncomeDialog` (cada estado, os avisos, "Voltar ao padrão" e o erro com os campos mantidos), `OneOffIncomeForm` (limites e a chave estável nas tentativas) e a seção com `MonthNav`.
  - Ponta a ponta em `e2e/u2-income/` (Chromium Pixel 7, `pt-BR`, axe):
    - `adjust.spec.ts`: ajustar dezembro e ver janeiro sem ajuste, desfazer e ajustar para zero (AC1.3.1 a AC1.3.3);
    - `one-off.spec.ts`: lançar e excluir uma avulsa e ver o total (AC1.3.5);
    - `split.spec.ts`: duas contas, a Divisão do mês aberto recalculada (AC1.3.6);
    - `keyboard.spec.ts`: F2, F3 e F4 só com o teclado e o axe em cada estado de R4 (NFR6.2).

  Rodar.

### Publicação e documentação

- [x] **Step 21. Conferência de homologação.** Em `e2e/homologacao/entrega.spec.ts`, na passagem só de leitura de Perfil > Rendimentos, ver a seção "Entradas do mês" pelo `data-testid` `month-income-section`, com o mês atual. Sem abrir R4 e sem gravar nada. (cicd-pipeline.md)
- [x] **Step 22. Documentos de operação.**
  - `docs/operacao/observabilidade.md`: os quatro códigos, a consulta `route like 'income_one_off.%'`, e a nota de que o p95 em operação é conferido por consulta manual, sem alerta, enquanto o SLO é aplicado nos testes (R-02 da revisão da infraestrutura).
  - `docs/operacao/volta-atras.md`: a seção "Migração dos ajustes e avulsas (U2)". Voltar o código pela Vercel funciona. `app.person_month_incomes` continua com o corpo de U2, então um ajuste já gravado continua valendo na Divisão sem aparecer na tela de U1. Isso é aceito, ou corrigido com uma migração nova (R-01 da revisão da infraestrutura).

  (NFR7.9, NFR10.5)
- [x] **Step 23. Rodar `npm run verify` inteiro** e corrigir o que falhar, sem baixar o piso de 80%.

## Assumptions

Nenhuma. Toda tabela, coluna, índice, função e texto do plano vem de `entities.md`, `rules.md`, do desenho não funcional (com D-01) ou de `interaction-spec.md`.

## Arquivos da pessoa que o plano muda

Pela regra dos arquivos que já existiam, só `docs/operacao/observabilidade.md` e `docs/operacao/volta-atras.md` (Step 22). Cada mudança vem de um requisito ou de uma revisão. `contract-summary.md` (Step 1) é um registro desta intenção.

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
