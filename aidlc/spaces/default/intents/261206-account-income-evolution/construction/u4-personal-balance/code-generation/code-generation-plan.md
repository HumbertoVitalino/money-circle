# Plano de código — U4 (patrimônio, saldo, painel e Pendências)

## Summary

- Builds: o patrimônio informado e as boas-vindas com "Fazer depois"; o saldo do mês e acumulado da pessoa, com "parcial", calculado na leitura sobre um resumo guardado por mês que é invalidado a partir do mês mudado (ADR-012, escolhido no portão de B4); o painel geral em `/painel` (saldo, Pendências, minha parte por organizador e por categoria, gastos do mês); a lista do mês com filtros; a tela de Pendências; o topo do organizador só com saídas e a minha parte; a tabela de saídas que guarda os organizadores deixados; a exclusão do patrimônio com a conta; a semente e o Lighthouse do painel na entrega e no `verify`
- Touches: `supabase/migrations/` (duas migrações novas, só acrescentam: a de U4 e a do resumo guardado), `src/personal-balance/` (módulo novo), `src/ledger/`, `src/income-split/`, `src/monthly-overview/`, `src/account/`, `src/organizers/`, `src/shared-kernel/money.ts`, `src/platform/` (esquema, registrador e eventos), `src/ui-kit/` (componentes novos e `TransactionRow`, `OrganizerSwitcher`, `BalanceCard`), `src/app/` (painel, boas-vindas, lista, Pendências, Perfil > Rendimentos, topo do organizador, destino depois de entrar), `src/testing/in-memory.ts`, `tests/integration/u4-balance/`, `e2e/u4-balance/`, `e2e/homologacao/entrega.spec.ts`, `eslint.config.mjs`, `scripts/` (semente, Lighthouse e `verify.mjs`), `.github/workflows/deliver.yml`, `.gitignore`, `.prettierignore`, `docs/operacao/` e `inception/contract-design/contract-summary.md`
- Tests: cerca de 80 de unidade e componente (com 1 teste de propriedade), 75 de integração contra o Supabase local (com equivalência, desempenho, planos e o resumo guardado, com 1 teste de propriedade), 8 arquivos ponta a ponta com o axe e o Lighthouse do painel
- Adds: 1 tabela que o desenho não nomeia (`app.balance_dirty_log`, Step 22); see Assumptions

**Entradas:**
- o desenho funcional de U4: `functional-spec.md` (F1 a F10, "Mudanças nos contratos", "Limite da leitura dos organizadores deixados"), `entities.md` e `rules.md` (BR1.1 a BR8.4);
- os requisitos não funcionais de U4 (NFR1.32 a NFR1.46, NFR2.21 a NFR2.28, NFR3.24 a NFR3.33, NFR4.4, NFR5.4, NFR7.17 a NFR7.21, NFR8.8, NFR8.9, NFR9.1, NFR10.8 e NFR10.9);
- o desenho não funcional de U4, com a resposta Q1 (tabela `app.membership_exit`) e os pontos da revisão:
  - saída e volta no mesmo mês;
  - `app.my_share_inputs` como uma função só;
  - a leitura dos organizadores deixados sempre chamada;
- a infraestrutura de U4 (`infrastructure-specification.md`, `monitoring-design.md`, `cicd-pipeline.md`), com os pontos da revisão:
  - o ponta a ponta de homologação;
  - a guarda do `semear`;
  - `.lighthouseci/` ignorado;
  - os detalhes da semente;
  - o tempo e o status do `semear`;
- `contract-summary` (contratos 1, 2, 3, 4, 5, 10, 11, 15 e 16), `unit-of-work.md` (U4), `mockups.md` (R1, R2, R3, R6, R7 e R8), `interaction-spec.md` (`PersonBalanceCard`, `PendingList`, `TransactionRow`, `CategoryBars`, `MonthNav`) e `bolt-plan.md` (B4);
- o Testing Contract do time: test-after, estratégia Standard e piso de 80% de linhas.

**Branch:** `feature/slice-1-core`, a mesma de U1 a U3. U4 fecha a fatia 1 e entra em `develop` no PR 2, junto com U2 e U3 (`team.md`).

**Rastreabilidade das histórias:**
- **US1.4:** boas-vindas, "Fazer depois" e patrimônio;
- **US3.1:** saldo do mês e acumulado, com "parcial";
- **US3.2:** mudar um mês passado muda os seguintes;
- **US3.3:** painel geral e lista do mês;
- **US3.4:** Pendências;
- **US3.5:** topo do organizador;
- **US7.1** (parte de U4): saldo e patrimônio só da pessoa; exportação sem eles;
- **US7.2** (parte de U4): exclusão do patrimônio e das saídas.

## Decisões do plano

- **O painel fica em `/painel`, não em `/inicio`.** `infrastructure-specification.md` dizia `/inicio`, mas `/inicio` é hoje a aba Lançamentos do organizador (`src/ui-kit/registrations/u1.ts`), que R8 mantém ("Organizador: Lançamentos, Resumo, Divisão, Membros"), e o ponta a ponta de homologação depende dela. O painel geral de R1 é uma tela nova. O destino depois de entrar, a raiz `/` e as telas que hoje levam a `/inicio` ao terminar um fluxo de entrada (aceite, confirmação de email, Google, convite) passam a levar a `/painel`. O resto de `/inicio` não muda. O Lighthouse do `deliver.yml` passa a medir `/painel`.
- **As Pendências ficam em `/pendencias`, a lista do mês em `/painel/gastos` e as boas-vindas em `/boas-vindas`.**
- **A `MonthlyOverviewPortV1` fica no código, sem uso**, como manda a regra de troca de versão do `contract-summary`: ela é apagada num pull request próprio, depois.
- **O resumo guardado por mês entra em U4 (Steps 14 e 15).** No portão de B4, NFR1.32 mediu 1.050,7 ms no p95 (limite de 1 s); o gargalo é `getMyShares` em 36 meses (805 ms, 108 chamadas a `app.month_split`). Você escolheu ir direto ao resumo guardado de ADR-012, sem testar antes o pool com 3 conexões. Como NFR1.42 prevê, o resumo entra antes das telas. Ele é invalidado dentro do mesmo comando que muda gasto, renda, participação, Divisão ou patrimônio, então nenhuma tela mostra saldo antigo (NFR9.1). Duas leituras dos requisitos mudam com ele:
  - **NFR9.1 e NFR1.45 pediam "nada de cache".** O resumo não é um cache de página nem de dados do Next.js, nem um serviço novo: são tabelas do próprio banco, mantidas por gatilhos na mesma transação. NFR1.45 estimava "uma linha por pessoa"; com o resumo, são cerca de 36 linhas por pessoa, mais uma por organizador e mês. Isso continua pequeno perto do limite do plano gratuito.
  - **O mês atual nunca é guardado**: ele é sempre calculado na leitura. Uma mudança num mês antigo faz a próxima leitura recalcular a partir dele. Por isso, NFR1.32 passa a ser medido em dois casos: com o resumo em dia e depois de uma mudança no mês atual. O pior caso, uma mudança no mês mais antigo, que recalcula os 36 meses, vai para o relatório com o teto de NFR1.42 (60 meses abaixo de 2 s).
- **As medidas que ainda falhavam depois do resumo (decisão sua, depois do Step 17).** Com o resumo em dia, NFR1.32 mediu 90,1 ms. Três medidas falharam, e nenhuma meta foi baixada:
  - **NFR1.34 passa a ser medido no uso real.** `getMyShares` de 36 meses mediu 1.351,3 ms (meta de 500 ms), mas o painel não faz mais essa busca: com o resumo em dia, ele pede só o mês atual e os meses a refazer. Você escolheu medir os 500 ms nessa busca real, o mês atual e o refazer depois de uma mudança, como foi feito com NFR1.32. O tempo dos 36 meses fica no relatório do CI, sem falhar.
  - **NFR1.42 é medido de novo, à parte.** Os 60 meses do zero mediram 3.841,6 ms (limite de 2 s); antes do `rows 10` em `private.my_membership_windows()`, uma rodada tinha dado 1.537,2 ms. A medida roda sozinha, algumas vezes, com e sem o `rows 10`, e fica a versão de melhor tempo. Se passar de 2 s nas duas, os números voltam para você antes de qualquer mudança de meta.
  - **O teste de plano confere a ausência de `Seq Scan`, não o nome do índice.** NFR1.39 pede que não haja `Seq Scan` em `app.transaction`, e isso está cumprido. O teste também exigia `transaction_organizer_list_idx`, mas o planejador escolhe `transaction_category_usage_idx`, que também começa por `organizer_id`. O teste passa a aceitar qualquer índice que comece por `organizer_id`, como pede `performance-design.md`.
- **O congelamento deixa de invalidar, e a marca de invalidação vira linhas só acrescentadas (decisão sua, no `verify`; Step 22).** O `verify` achou duas falhas causadas pelo resumo do Step 14, sem nenhuma meta baixada: o congelamento passou de 10 para 31 instruções (NFR1.7 e NFR1.16 pedem no máximo 10), por causa dos gatilhos de invalidação de `app.split_snapshot`, `app.split_snapshot_share` e `app.income_sharing_settings`; e aceitar um convite passou a esperar um congelamento (NFR3.5), porque os dois atualizam a mesma linha de `app.balance_dirty` da pessoa. Você escolheu as duas correções juntas:
  - **(a)** os três gatilhos não invalidam enquanto o congelamento roda. Nas saídas, o gatilho de `app.membership` já invalidou o organizador desde o início, na mesma transação; na retirada do consentimento, `app.withdraw_income_consent` invalida o organizador, fora do congelamento. O resultado continua igual ao cálculo desde o início;
  - **(b)** `app.balance_dirty`, atualizada a cada invalidação, dá lugar a `app.balance_dirty_log`, em que cada invalidação só acrescenta uma linha. Assim duas invalidações ao mesmo tempo nunca disputam a mesma linha. A invalidação também deixa de apagar as linhas do resumo: a leitura já ignora os meses a partir da menor marca.

## Passos

### Base

- [x] **Step 1. Contratos.** Atualizar `inception/contract-design/contract-summary.md` com o que o desenho de U4 decidiu, e os cabeçalhos dos arquivos de porta:
  - **contrato 2 (`LedgerPortV2`):**
    - `listMyMonthExpenses(month)` (BR5.4);
    - `getMyShareInputs` passa a incluir os meses dos organizadores deixados até o mês da saída, sem categoria, com `ShareInputV2.leftOrganizer: boolean` e `categoryId` nulo nessas linhas; as somas saem de `app.my_share_inputs`; `ensureMonth` não roda para organizadores deixados (BR3.3; NFR2.23, NFR2.24).
  - **contrato 3 (`IncomeSplitPortV1`, nova):**
    - `getMyShares(from, to)` na ordem de BR3.2 (`frozen`, `no-split`, `waiting`, `complete`);
    - os meses dos organizadores deixados entram com `left: true`, em `frozen` (com a cota) ou `left-unsettled` (sem cota) (BR3.3);
    - `listWaitingSplits(from, to)` por intervalo, e cada `missingMembers[]` ganha `isCaller` (BR6.3);
    - nenhum campo de renda (NFR2.25).
  - **contrato 4 (`MonthlyOverviewPortV2`):** `getMonthExpenseTotals` com `outsideTotalCents` (BR7.4).
  - **contrato 5 (`PersonalBalancePortV1`):**
    - `partial[]` ganha `month` e os motivos `left-unsettled` e `earlier-month-partial` (BR4.3);
    - `getMonthBalance` antes do início dá `VALIDATION month.beforeStart`, e mês malformado ou futuro dá `month.invalid` (BR1.3);
    - `byCategory` aceita a linha sem categoria (BR3.7);
    - entra `getMyMonthExpenses(month)` (BR5.4);
    - `getTotalWealth` devolve o saldo final até U6.
  - **contrato 11:** as leituras `app.my_month_splits` e `app.my_left_month_splits`, que só chamam ou leem o que a Divisão já guarda.
  - **contrato 15:** `app.delete_my_starting_wealth_on_account_deletion()` e `app.delete_my_membership_exits_on_account_deletion()`.
  - **contrato 16:** um acréscimo, com a decisão Q1 do desenho não funcional: `app.end_membership` grava também a linha de `app.membership_exit` nas saídas `left` e `removed`, antes de apagar `person_id`; a marca da transação não muda.
  - **Account:** `getWelcomeState()` e `deferWelcome()` no `AccountPortV1` (BR2.1, BR2.3).
- [x] **Step 2. Conferir o executor de testes.** Antes do primeiro teste, rodar o comando de integração de `unit-test-instructions.md`. Ele deve sair sem testes encontrados, o que confirma que o Vitest e o Supabase local estão prontos. Nenhuma mudança de configuração de teste é esperada; se a pasta nova não for incluída, ajustar só os padrões de arquivo, nunca o piso.

### Banco (camada de dados)

- [x] **Step 3. Migração `supabase/migrations/<horário>_u4_personal_balance.sql`**, numa transação, só acrescentando (NFR10.8):
  1. **Tabela `app.starting_wealth`** (entities.md `StartingWealth`; BR1.1, BR1.2; NFR2.21):
     - `person_id uuid primary key references app.user_profile(person_id)`, sem cascata;
     - `amount_cents bigint not null check (amount_cents between 0 and 9999999999)`;
     - `start_month date not null check (start_month = date_trunc('month', start_month))`;
     - `created_at` e `updated_at timestamptz not null default now()`;
     - RLS ligada e forçada; política `starting_wealth_select_own`; `revoke all` de `public`, `anon` e `authenticated`, depois `grant select` a `authenticated`;
     - gatilho `starting_wealth_immutable` (`before update`, `security invoker`): recusa com 42501 a mudança de `person_id` ou `start_month`.
  2. **Tabela `app.membership_exit`** (resposta Q1 do desenho não funcional; BR3.3; NFR2.24):
     - `membership_id uuid primary key references app.membership(id) on delete cascade`;
     - `person_id uuid not null references app.user_profile(person_id)`, sem cascata;
     - `organizer_id uuid not null references app.organizer(id)`;
     - `ended_month date not null` (o mês de `ended_at` em `America/Sao_Paulo`);
     - índice `membership_exit_person_idx (person_id, organizer_id)` (NFR1.39);
     - RLS ligada e forçada; política `membership_exit_select_own`; só `select` para `authenticated`.
  3. **Coluna `app.user_profile.welcome_deferred_at timestamptz null`** (entities.md `UserProfile`; BR2.3; NFR2.22), sem `grant update`; gatilho `user_profile_welcome_once` (`before update of welcome_deferred_at`): recusa com 42501 mudar a marca já gravada.
  4. **Funções de gravação**, todas `security definer`, `set search_path = ''`, dono `postgres`, `revoke all ... from public, anon, service_role` e `grant execute ... to authenticated`:
     - `app.set_my_starting_wealth(p_amount_cents bigint) returns table (amount_cents bigint, start_month date, created boolean)`: 42501 sem `auth.uid()`; 22023 fora da faixa; `insert ... on conflict (person_id) do update` só de `amount_cents` e `updated_at`; `start_month` é o mês atual em `America/Sao_Paulo` (BR1.2; NFR3.31);
     - `app.defer_my_welcome() returns timestamptz`: `coalesce(welcome_deferred_at, now())` só da própria pessoa (BR2.3).
  5. **`app.end_membership` recriada** com a mesma assinatura e os mesmos privilégios: nos motivos `left` e `removed`, com `person_id` presente, insere a linha de `app.membership_exit` antes do `update` que apaga a pessoa, no ponto em que já grava a marca do contrato 16 (Q1).
  6. **Leituras restritas** (NFR2.23 a NFR2.25):
     - `private.my_membership_windows()`: as janelas de `security-design.md` (participações ativas e encerradas de `auth.uid()`, cada uma com `from_month` e `to_month`); nenhum papel cliente executa;
     - `app.my_share_inputs(p_from text, p_to text)`: **uma função só**, `plpgsql`, `stable`, com as guardas (42501 sem sessão; 22023 mês malformado ou intervalo invertido) e a consulta das somas sobre as janelas, com o mesmo `case` de regra de `buildShareInputsQuery` e as linhas de organizador deixado sem categoria até `ended_month`;
     - `app.my_month_splits(p_from text, p_to text)`: chama `app.month_split` para cada janela ativa de organizador compartilhado e mês, e copia só a situação, a proporção e a cota da pessoa, `has_split_expenses` e `missing` com `isCaller`. **Num mês congelado**, a cota é procurada em `app.split_snapshot_share` por qualquer vínculo da pessoa no organizador (o ativo ou um de `app.membership_exit`), o que cobre a saída e volta no mesmo mês;
     - `app.my_left_month_splits(p_from text, p_to text)`: para cada janela encerrada e mês, `frozen` com a cota daquele vínculo ou `not-frozen`.
  7. **Funções de exclusão** (contrato 15; NFR2.27), no padrão de `app.delete_my_income_on_account_deletion` (`app.account_deleting` primeiro):
     - `app.delete_my_starting_wealth_on_account_deletion()`;
     - `app.delete_my_membership_exits_on_account_deletion()`.
- [x] **Step 4. Esquema Drizzle.** Em `src/platform/db/schema.ts`: as tabelas `startingWealth` e `membershipExit`, a coluna `welcomeDeferredAt` de `userProfile` e o índice. Gerar e conferir o snapshot de `supabase/migrations/meta`, como em U1 a U3.
- [x] **Step 5. Testes do banco (depois dos Steps 3 e 4).** Em `tests/integration/u4-balance/`:
  - `wealth.test.ts`: gravação, zero, faixa, `start_month` fixo na mudança, gatilho também para `postgres`, sem INSERT, UPDATE ou DELETE direto; concorrência da primeira gravação com duas conexões (NFR2.21, NFR3.31);
  - `welcome.test.ts`: uma vez só, sem UPDATE direto da coluna (NFR2.22);
  - `exits.test.ts`: a saída e a remoção gravam a linha, `account-deleted` não grava, Rafa não lê a linha de Ana, apagar o organizador apaga as linhas (Q1);
  - `windows.test.ts`: uma participação, saída e volta em meses diferentes e no mesmo mês, organizador apagado (NFR2.24 (e));
  - `share-inputs.test.ts`: as somas por regra, os organizadores deixados até a saída e sem categoria, nada de outra pessoa, não membro, as colunas devolvidas (NFR2.23, NFR2.24, NFR3.30);
  - `month-splits.test.ts`: a ordem de BR3.2, um só membro, espera com e sem gasto Dividido, congelado com saída e volta no mesmo mês, nenhuma coluna de renda (NFR2.25, NFR3.28);
  - `left-splits.test.ts`: congelado com a cota do vínculo, não congelado, nada depois da saída (NFR2.24, NFR3.30);
  - `privileges.test.ts`: o catálogo das funções novas e da `app.end_membership` recriada (`prosecdef`, `search_path`, dono, `EXECUTE` por papel), privilégios de tabela e de coluna e `relforcerowsecurity` (NFR2.20 a NFR2.27);
  - `deletion.test.ts`: as duas funções fora da exclusão dão 42501; a ordem do ADR-018 e a falha forçada que desfaz tudo (NFR2.27, NFR3.33);
  - `migration.test.ts`: aplica até U3, grava saídas e perfis, aplica U4 e roda os testes de saída de U1 a U3; também do zero (NFR10.8).

### Acesso a dados

- [x] **Step 6. Repositórios.**
  - `src/personal-balance/infrastructure/starting-wealth-repository.ts`: ler a linha da pessoa; gravar por `app.set_my_starting_wealth`; apagar pela função de exclusão. Os centavos chegam como `bigint` e passam por `centsFromDb` (NFR3.24).
  - `src/ledger/infrastructure/transaction-repository.ts`: `shareInputs` troca a consulta sob RLS por `app.my_share_inputs`; `listMyMonthExpenses(month)` sob a RLS de hoje, por `transaction_organizer_list_idx` (NFR2.28); `outsideTotalCents` na consulta de totais do mês (BR7.4; NFR1.38).
  - `src/income-split/infrastructure/split-repository.ts`: `myMonthSplits` e `myLeftMonthSplits`, com o parser fechado da resposta, como o de `app.month_split`.
  - `src/account/infrastructure/user-profile-repository.ts`: ler `welcome_deferred_at` e chamar `app.defer_my_welcome`.
  - `src/organizers/infrastructure/`: chamar `app.delete_my_membership_exits_on_account_deletion`.
- [x] **Step 7. Testes dos repositórios (depois do Step 6).** `tests/integration/u4-balance/repositories.test.ts`: cada leitura e gravação com a sessão de cada pessoa, a recusa de quem não é membro e o parser recusando resposta fora do formato.

### Regras de negócio

- [x] **Step 8. Domínio.**
  - `src/shared-kernel/money.ts`: `addCents`, `subCents` e `centsFromDb`, que devolvem `OVERFLOW` fora do inteiro seguro (NFR3.24); o `distribute` interno passa a aceitar a ordem como parâmetro, e a Divisão continua com a ordem de hoje.
  - `src/personal-balance/domain/`:
    - `starting-wealth.ts`: validação de BR1.1 e o mês de início (BR1.2, BR1.3);
    - `share-lines.ts`: as regras `full`, `split` e `zero` por organizador e mês, a cota pela situação de BR3.2 e o organizador deixado de BR3.3 (BR3.1 a BR3.5, BR3.8);
    - `distribute-share.ts`: o maior resto em dois níveis, com os desempates de BR3.6, e a linha "Divisão congelada" de BR3.7;
    - `month-balance.ts`: `computeMonthBalances`, que percorre os meses e propaga o parcial (BR4.1 a BR4.4);
    - `category-key.ts`: a chave de BR5.3 (NFR8.9);
    - `expense-lines.ts`: as marcas de BR5.4, a linha de resumo do organizador deixado e os filtros de BR5.5;
    - `reconcile.ts`: a conferência das quatro somas (NFR3.26);
    - `welcome.ts`: quando mostrar as boas-vindas (BR2.1, BR2.4).
  - `eslint.config.mjs`: `no-restricted-globals` (`parseFloat`) e `no-restricted-properties` (`toFixed`) em `src/personal-balance/**` (NFR3.24).
- [x] **Step 9. Testes do domínio (depois do Step 8).** Vitest, ao lado de cada arquivo:
  - cada regra com limites e os exemplos de centavos de `rules.md`;
  - o teste de propriedade de `distribute-share` com gerador próprio de semente fixa e 1.000 casos, mais o exemplo de BR3.6 (NFR3.25);
  - `OVERFLOW` em `addCents`, `subCents` e `centsFromDb`;
  - o parcial em dezembro propagado para janeiro e fevereiro, e o `left-unsettled` que não some (NFR3.29);
  - a chave com "Mercado", " mercado ", "MERCADO", "Mércado" e "Mercado 2".

### Casos de uso e portas

- [x] **Step 10. Portas e casos de uso.**
  - `src/personal-balance/contracts/personal-balance-port.v1.ts` e `src/personal-balance/application/`: `getStartingWealth`, `setStartingWealth`, `getMonthBalance` (patrimônio primeiro, depois as três leituras por `Promise.all`; NFR1.32, NFR1.35), `getMyMonthBreakdown`, `getMyMonthExpenses`, `getMyOrganizerShare`, `getTotalWealth` e `onAccountDeletedPersonalBalance` (BR8.4).
  - `src/income-split/contracts/income-split-port.v1.ts` e `src/income-split/application/`: `getMyShares` (sempre as duas funções de intervalo) e `listWaitingSplits(from, to)`; `MySplitShareV1` sem campo de renda.
  - `src/monthly-overview/contracts/monthly-overview-port.v2.ts` e `src/monthly-overview/application/`: `getMonthExpenseTotals`; o resumo e o topo do organizador deixam de ter "entradas menos gastos" (BR7.1 a BR7.3).
  - `src/ledger/`: `listMyMonthExpenses` na porta e `getMyShareInputs` sem `ensureMonth` nos organizadores deixados.
  - `src/account/`: `getWelcomeState` e `deferWelcome`.
  - `src/organizers/`: o passo (5) da reação a `AccountDeleted`.
  - `src/platform/events/`: o PersonalBalance assina `AccountDeleted` depois do PersonalIncome, e `catalog.asyncapi.yaml` registra os dois na ordem do ADR-018 (NFR3.33).
- [x] **Step 11. Registrador.** Em `src/platform/log/logger.ts`: os prefixos `starting_wealth`, `welcome`, `dashboard` e `balance` na lista de rotas, e os campos `block`, `month`, `organizerIds` e `created`, cada um com a sua validação em `sanitizeLogEntry` (NFR7.17 a NFR7.20).
- [x] **Step 12. Dublês em memória.** Em `src/testing/in-memory.ts`: `startingWealth`, `welcomeDeferredAt`, `membershipExits` (gravado pelo `endMembership` do dublê), as janelas e as leituras `myShareInputs`, `myMonthSplits` e `myLeftMonthSplits`, com o mesmo comportamento das funções do Step 3 (NFR8.8; `team.md`).
- [x] **Step 13. Testes dos casos de uso, da plataforma, da equivalência e do desempenho (depois dos Steps 10 a 12).**
  - Vitest, com os dublês: cada caso de uso com o caminho feliz e dois casos de erro; as três leituras começam antes de qualquer uma terminar (NFR1.35); a ordem dos assinantes de `AccountDeleted`; o registrador com os códigos e os campos novos.
  - `tests/integration/u4-balance/equivalence.test.ts`: as mesmas cenas no Supabase local e nos dublês, com cada escolha, confirmação, participação encerrada, mês congelado, organizador deixado e saída e volta (NFR8.8).
  - `tests/integration/u4-balance/balance.test.ts`: os exemplos de NFR3.26 a NFR3.30.
  - `tests/integration/u4-balance/performance.test.ts` e `plans.test.ts`, com o gerador `tests/integration/u4-balance/reference-volume.sql` (volume de Q1 e 1.000 organizadores de fundo): NFR1.32 a NFR1.39, NFR1.41, NFR1.42 e NFR1.46, com o tempo de cada passo do orçamento no relatório.
  - **Portão de B4:** se NFR1.32 passar de 1 s, parar antes das telas e trazer o resultado para você, com a ordem de `performance-design.md` (pool com 3 conexões, depois o resumo guardado).

### Resumo guardado por mês (decisão de B4)

- [x] **Step 14. Resumo guardado por mês (ADR-012; NFR1.32, NFR1.42, NFR9.1).** O PersonalBalance passa a guardar um resumo por mês, invalidado a partir do mês mudado, como ADR-012 prevê para quando o tempo do saldo passa de 1 s.
  - **Antes de tudo, corrigir o defeito que `equivalence.test.ts` achou.** No banco, `getMonthBalance` lança `BalanceOverflow` em `organizerShares` na cena mista, e `getMyShares` de Rafa não traz os meses do organizador que ele deixou. Isso precisa ser corrigido primeiro, porque o resumo guarda o que o cálculo devolve.
  1. **Migração nova `supabase/migrations/<horário>_u4_balance_summary.sql`**, numa transação, só acrescentando (NFR10.8):
     - **Tabela `app.balance_month_summary`** (ADR-012, "um resumo por mês"):
       - `person_id uuid references app.user_profile(person_id)`, sem cascata;
       - `month date not null`, com o mesmo `check` de primeiro dia do mês de `starting_wealth`;
       - `income_cents`, `my_expenses_cents` e `closing_cents bigint not null`: os números de `MonthBalanceV1` de que o mês seguinte precisa;
       - `computed_at timestamptz not null default now()`;
       - chave primária `(person_id, month)`.
     - **Tabela `app.balance_month_organizer`** (a minha parte por organizador e mês, lida pelo topo do organizador, pelas Pendências e pelo parcial herdado de BR4.3):
       - `person_id uuid` e `month date`;
       - `organizer_id uuid references app.organizer(id) on delete cascade`;
       - `my_share_cents bigint not null`;
       - `split_status text not null`, com `check` nos valores de BR3.2 e BR3.3 (`frozen`, `no-split`, `waiting`, `complete`, `left-unsettled`) e mais `none`, para o organizador sem Divisão no mês;
       - `left boolean not null`;
       - chave primária `(person_id, month, organizer_id)`;
       - chave estrangeira `(person_id, month)` para `app.balance_month_summary`, com `on delete cascade`.
     - **Tabela `app.balance_dirty`** (a marca de "invalidado a partir do mês mudado"):
       - `person_id uuid primary key references app.user_profile(person_id)`;
       - `from_month date null`: o primeiro mês que precisa ser recalculado, nulo quando tudo está em dia;
       - `version bigint not null default 0`: sobe a cada invalidação, para que a gravação do resumo não desfaça uma mudança feita durante o cálculo.
     - **Nas três tabelas:**
       - RLS ligada e forçada, com política de leitura só das linhas da própria pessoa;
       - `revoke all` de `public`, `anon` e `authenticated`, sem nenhum `grant` de escrita;
       - nenhum valor de outra pessoa: só números da própria pessoa (NFR2.25).
     - **Invalidação no mesmo comando da mudança** (NFR9.1). Gatilhos `after insert or update or delete`, `security definer` e `set search_path = ''` chamam `private.invalidate_balance(p_person_ids uuid[], p_from_month date)`. Essa função baixa `from_month` para o menor mês, sobe `version` e apaga as linhas do resumo a partir daquele mês. Quem é invalidado, por tabela:
       - `app.transaction` (o mês antigo e o novo, pela regra de mês do Ledger, inclusive o mês da fatura do cartão): todas as pessoas com janela naquele organizador e mês, seja participação ativa ou saída até `ended_month`;
       - `app.card` (mudança do dia de fechamento): as mesmas pessoas, a partir do mês do primeiro gasto do cartão;
       - `app.income_source`, `app.income_source_amount`, `app.income_source_adjustment`, `app.income_one_off` e `app.income_sharing_settings`: a própria pessoa e quem divide com ela um organizador compartilhado a partir daquele mês, porque a renda muda a proporção da Divisão;
       - `app.membership` e `app.membership_exit` (entrada, saída, remoção e volta): a pessoa e os outros membros do organizador, a partir do mês da mudança;
       - `app.split_snapshot` e `app.split_snapshot_share` (congelar e descongelar): todos os membros daquele organizador, a partir daquele mês;
       - `app.organizer` (apagado): os membros, a partir do primeiro mês do organizador;
       - `app.starting_wealth`: a própria pessoa, desde o início.
     - **Leitura `app.my_balance_summary(p_to text)`**, com as mesmas guardas de `app.my_share_inputs`. Devolve:
       - as linhas de `balance_month_summary` e `balance_month_organizer` da pessoa anteriores a `from_month` e a `p_to`;
       - `from_month` e `version`.
     - **Gravação `app.save_my_balance_summary(p_version bigint, p_months jsonb)`:**
       - grava os meses recalculados só se `version` ainda for `p_version`; senão, não grava nada e devolve `false`;
       - leva `from_month` para o mês seguinte ao último gravado;
       - nunca grava o mês atual nem meses futuros em `America/Sao_Paulo`: esses são sempre calculados na leitura;
       - os centavos chegam no JSON como texto, nunca como número de ponto flutuante.
     - **Exclusão (contrato 15):** `app.delete_my_balance_summary_on_account_deletion()`, no padrão das funções de exclusão do Step 3, chamada pela reação do PersonalBalance a `AccountDeleted` antes de apagar o patrimônio.
     - **Privilégios:** todas as funções com dono `postgres`, `revoke all ... from public, anon, service_role`, e `grant execute ... to authenticated` só nas três públicas. Nenhum papel cliente executa `private.invalidate_balance`.
  2. **Esquema Drizzle e snapshot de `supabase/migrations/meta`**, como no Step 4.
  3. **Repositório e dublês:**
     - `src/personal-balance/infrastructure/balance-summary-repository.ts`: ler e gravar, com `centsFromDb`;
     - em `src/testing/in-memory.ts`, o resumo, a marca e a mesma invalidação a cada gravação do dublê (NFR8.8; `team.md`).
  4. **Caso de uso:**
     - `computeMonthFor` lê o resumo primeiro;
     - as três leituras de NFR1.35 e `getMyShares` cobrem só os meses a partir do primeiro mês sem resumo;
     - `computeMonthBalances` recebe o saldo de abertura e o parcial herdado do último mês guardado;
     - depois do cálculo, grava os meses passados que faltavam; uma falha ao gravar é registrada (`balance.summary_save_failed`, NFR7.19) e não muda a resposta;
     - as Pendências chamam `listWaitingSplits` só no intervalo dos meses em espera.

     O resultado continua o mesmo do cálculo desde o início.
  5. **Contratos:** acrescentar ao `contract-summary.md` (contratos 5, 11 e 15) as tabelas, as funções e o lugar da exclusão na ordem do ADR-018.
- [x] **Step 15. Testes do resumo (depois do Step 14).**
  - **`tests/integration/u4-balance/summary.test.ts`:**
    - cada gatilho invalida as pessoas certas a partir do mês certo, e só elas (um caso por tabela da lista do Step 14);
    - ninguém lê nem grava o resumo de outra pessoa;
    - gravar com `version` velha não grava nada;
    - o mês atual nunca é guardado;
    - privilégios das funções e das tabelas, e `relforcerowsecurity` (NFR2.20 a NFR2.27).
  - **Teste de propriedade** com semente fixa, contra o Supabase local e contra os dublês: uma sequência sorteada de mudanças (gastos, rendas, entradas e saídas, congelamentos, patrimônio). Depois de cada uma, o saldo lido com o resumo é igual ao calculado desde o início sem resumo.
  - **`equivalence.test.ts`** verde de novo, com o defeito corrigido.
  - **`performance.test.ts` e `plans.test.ts` de novo:**
    - NFR1.32 a NFR1.38 medidos com o resumo em dia e depois de uma mudança no mês atual, os dois dentro das metas;
    - a mudança no mês mais antigo, que recalcula os 36 meses, medida e levada ao relatório, com o teto de NFR1.42 (60 meses abaixo de 2 s);
    - se NFR1.32 ainda passar de 1 s com o resumo em dia, parar antes das telas e trazer o resultado.

### Ações do servidor

- [x] **Step 16. Composição, handlers e ações.**
  - `src/app/_server/personal-balance-use-cases.ts`: `BALANCE_ROUTES`; `computeMonthFor(sessionId, month)` com `cache()` do React, só dentro do pedido (NFR1.36, NFR9.1); a leitura de cada bloco por `observe` com `block`; `balance.sum_mismatch` e `balance.overflow` (NFR7.19); as Pendências compostas do Ledger e do IncomeSplit (BR6.1 a BR6.3).
  - `src/app/(app)/balance-handlers.ts` e `balance-actions.ts`: `setStartingWealth` (zod de 0 a 9.999.999.999 depois de `parseBrlToCents`) e `deferWelcome`, pelo `handle(route, schema, run)`, que passa por `guarded` e `isSameOrigin`; nenhuma recebe identificador de pessoa.
  - Destino depois de entrar (F1; BR2.1, BR2.2): o destino de `auth-handlers.ts`, `src/app/page.tsx`, `src/proxy.ts`, `auth/confirmar/confirm.ts`, `auth/google/google.ts`, `antes-de-comecar` e o aceite do convite passam a levar a `/painel`; a página do painel manda às boas-vindas quando `welcome.ts` diz que sim.
  - `revalidatePath("/painel")` e `revalidatePath("/pendencias")` nas ações que mudam gasto, renda, patrimônio ou "de quem é" (NFR9.1).
- [x] **Step 17. Testes das ações (depois do Step 16).** Vitest: cada ação com outra origem, valor inválido e caminho feliz; os resultados `ok`, `VALIDATION`, `NOT_FOUND` e `unexpected` (NFR7.20); o destino depois de entrar para cada combinação de fonte, patrimônio, marca e aceite. Integração `tests/integration/u4-balance/server.test.ts`: a ação com a sessão real e a linha de registro sem valores.

### Telas

- [x] **Step 18. Componentes e telas**, com `data-testid` em todo elemento interativo:
  - `src/ui-kit/PersonBalanceCard/` (de `interaction-spec.md`): os estados default, loading, empty, before-start, partial, negative e error;
  - `src/ui-kit/PendingList/`: as seções Para confirmar, Recusados e Divisão esperando, com os estados de `interaction-spec.md`;
  - `src/ui-kit/BlockErrorBoundary/`: o aviso do bloco com [Tentar de novo] por `router.refresh()` (NFR3.32);
  - `src/ui-kit/StartingWealthForm/`: o campo em reais, o aviso de mudança e o texto do mês de início (F3);
  - `src/ui-kit/MyShareList/`: "Gastos por organizador" com a Soma (BR5.2);
  - `TransactionRow`: organizador, categoria e as marcas de BR5.4 em texto; `CategoryBars` em "Gastos por categoria"; `MonthNav` no painel;
  - `BalanceCard` e `OrganizerSwitcher`: saídas do mês pela `MonthlyOverviewPortV2` (BR7.1 a BR7.3);
  - páginas:
    - `src/app/(app)/painel/page.tsx` (R1): `force-dynamic`, um `Suspense` e um `BlockErrorBoundary` por bloco, o cálculo do mês disparado antes dos blocos, sem os blocos das fatias seguintes (BR5.8; NFR1.40);
    - `src/app/boas-vindas/page.tsx` (R2), depois do aceite;
    - a seção Patrimônio em `src/app/(app)/perfil/rendimentos/page.tsx` (R3);
    - `src/app/(app)/painel/gastos/page.tsx` (R6), com os filtros e o rodapé;
    - `src/app/(app)/pendencias/page.tsx` (R7);
    - o topo do organizador em `/inicio` e `/resumo` (R8), com "Saídas do mês", "Minha parte" e a linha do que ficou fora.
- [x] **Step 19. Testes das telas (depois do Step 18).**
  - Componentes: cada estado de `PersonBalanceCard` e `PendingList`; um bloco que falha sem derrubar os outros (NFR3.32); o formulário do patrimônio; as marcas de `TransactionRow`.
  - Ponta a ponta em `e2e/u4-balance/`, com o axe e o teclado:
    - `welcome.spec.ts`: aceite, boas-vindas, "Fazer depois" e o estado vazio;
    - `wealth.spec.ts`: informar e mudar o patrimônio;
    - `dashboard.spec.ts`: os blocos, o seletor de mês e "Entradas do mês";
    - `month-list.spec.ts`: os filtros e o rodapé;
    - `pending.spec.ts`: confirmar, recusar e decidir um recusado;
    - `organizer-top.spec.ts`: saídas, minha parte e o que ficou fora;
    - `recalc.spec.ts`: Rafa muda um gasto Dividido e Ana vê o saldo novo (NFR9.1);
    - `left-organizer.spec.ts`: sair e ver os meses até a saída.
  - Ajustar os testes antigos que dependem do destino `/inicio` depois de entrar ou do saldo "entradas menos gastos" do `BalanceCard`.
  - `e2e/homologacao/entrega.spec.ts`: depois de entrar, conferir o bloco do saldo em `/painel` e então ir a `/inicio`, escolher o Pessoal no seletor e registrar os R$ 50,00 como hoje.

### Entrega e verificação

- [x] **Step 20. Entrega e `verify`.**
  - `scripts/seed-dashboard-reference.mjs`, idempotente:
    - acha a conta fixa pelo email;
    - garante o patrimônio com início 36 meses antes, apagando e recriando a linha só quando o início for outro;
    - garante uma fonte de renda aberta da conta;
    - garante os 3 organizadores compartilhados de nome fixo, só com a conta como membro, com as categorias de sempre do produto, sem mudar o organizador atual da conta;
    - completa até cerca de 100 gastos por mês em cada um, só em dias anteriores a hoje;
    - grava organizadores, fonte e gastos com a sessão da conta (`role authenticated` e o `sub` dela);
    - recusa rodar sem a referência do projeto de homologação.
  - `.github/workflows/deliver.yml`:
    - o trabalho `semear`, com `environment: homologacao`, `if: github.ref_name == 'develop'`, `needs: migrate`, `timeout-minutes: 10` e a URL do banco mascarada (`::add-mask::`);
    - um passo `if: failure()` que marca `entrega-homologacao` como vermelha;
    - `conferir` com `needs: [publish, seed]` e `if: ${{ !failure() && !cancelled() }}`;
    - o Lighthouse em `/painel`.
  - `scripts/lighthouse-dashboard.mjs` e a etapa "painel (Lighthouse)" em `scripts/verify.mjs`, entre "ponta a ponta" e "cobertura":
    - monta a pessoa de referência com `reference-volume.sql`;
    - entra pela autenticação local e sobe `next start` na porta 3100, sobre o build do ponta a ponta;
    - roda `@lhci/cli@0.16.1` com o Chromium do Playwright, mediana de 3;
    - falha acima de 3.000 ms e sempre para o servidor (NFR1.40 (2)).
  - `.gitignore` e `.prettierignore`: `.lighthouseci/`.
- [x] **Step 21. Documentos de operação.** `docs/operacao/observabilidade.md` com os códigos e as consultas de NFR7.21, inclusive `balance.summary_save_failed`; `docs/operacao/volta-atras.md` com a seção "Saldo e painel (U4)" (NFR10.9), que também explica como apagar o resumo guardado de uma pessoa para que tudo seja recalculado.
- [x] **Step 22. Congelamento sem invalidar e marca só acrescentada (decisão sua, no `verify`; NFR1.7, NFR1.16, NFR3.5, NFR9.1, ADR-012).** Migração nova `supabase/migrations/<horário>_u4_balance_dirty_log.sql`, numa transação, só para a frente: a migração do resumo do Step 14 não é editada.
  1. **O congelamento não invalida (a; NFR1.7, NFR1.16):**
     - `app.freeze_split_on_exit` recriada com a mesma assinatura, o mesmo corpo e os mesmos privilégios, mais uma marca local da transação (`app.balance_freezing`) ligada antes das gravações do congelamento e desligada no fim, por atribuição simples, que não é uma instrução a mais;
     - os gatilhos de invalidação de `app.split_snapshot`, `app.split_snapshot_share` e `app.income_sharing_settings` recriados com um `when` que pula a invalidação enquanto a marca está ligada;
     - nas saídas (`left`, `removed`, `account-deleted`), o congelamento só grava depois de `app.end_membership` na mesma transação, cujo gatilho de `app.membership` já invalidou o organizador desde o início;
     - `app.withdraw_income_consent` recriada com a mesma assinatura e os mesmos privilégios: invalida o organizador desde o início, fora do congelamento, e só então congela. Uma chamada direta de `app.freeze_split_on_exit` com `consent-withdrawn`, sem passar por ela, não liga a marca e invalida pelos gatilhos, como hoje.
  2. **Tabela `app.balance_dirty_log`** (b; a marca só acrescentada, no lugar de `app.balance_dirty`, que é apagada nesta migração):
     - `id bigint generated always as identity primary key`: a identidade de cada marca, que nunca é atualizada; duas invalidações ao mesmo tempo nunca esperam uma pela outra (NFR3.5);
     - `person_id uuid not null references app.user_profile(person_id)`, sem cascata: de quem é o resumo invalidado (ADR-012, NFR9.1); sai pela função de exclusão do contrato 15;
     - `from_month date null`, com o `check` de primeiro dia do mês: o primeiro mês a recalcular; nulo é desde o início da pessoa (NFR9.1);
     - `xact_id xid8 not null default pg_current_xact_id()`: a transação que fez a mudança. A gravação do resumo só consome as marcas visíveis no instantâneo da leitura, e assim nunca esconde uma mudança feita durante o cálculo (no lugar de `version`; NFR9.1, ADR-012);
     - índice `balance_dirty_log_person_idx (person_id)`, para a leitura e a gravação da pessoa;
     - RLS ligada e forçada, política de leitura só das próprias linhas, `revoke all` de `public`, `anon`, `authenticated` e `service_role`, e só `grant select` a `authenticated`, sem nenhum `grant` de escrita (NFR2.20 a NFR2.27).
  3. **Funções recriadas, com os mesmos privilégios:**
     - `private.invalidate_balance`: só acrescenta uma linha por pessoa, sem atualizar nem apagar nada; não acrescenta quando a mesma transação já deixou uma marca da pessoa que cobre o mês;
     - `app.my_balance_summary(p_to)`: `fromMonth` é o menor `from_month` das marcas da pessoa (o início dela, quando uma marca é nula), e `version` passa a ser o instantâneo da leitura (`pg_current_snapshot()`, em texto);
     - `app.save_my_balance_summary(p_version text, p_months jsonb)` no lugar da versão com `bigint`, que é apagada: uma gravação por pessoa de cada vez (trava consultiva da transação); não grava nada e devolve `false` quando há uma marca confirmada depois da leitura; senão, grava os meses, apaga só as marcas visíveis no instantâneo da leitura e, se parou antes do mês anterior ao atual, acrescenta uma marca no mês seguinte ao último gravado;
     - `app.delete_my_balance_summary_on_account_deletion()`: apaga também as marcas da pessoa (contrato 15).
  4. **Esquema Drizzle e snapshot de `supabase/migrations/meta`**, como no Step 4; o repositório do resumo com `version` em texto; os dublês de `src/testing/in-memory.ts` com as marcas só acrescentadas (NFR8.8; `team.md`); `contract-summary.md` (contratos 5, 11 e 15); e `docs/operacao/volta-atras.md`, onde explica como apagar o resumo de uma pessoa.
  5. **Testes (depois de cada camada):**
     - `summary.test.ts`: a marca nova (cada invalidação só acrescenta; a gravação consome só as marcas que a leitura viu; uma marca de outra transação ainda aberta não é consumida); o congelamento que não invalida, mas deixa o saldo igual ao calculado desde o início; privilégios da tabela nova;
     - um caso de concorrência: aceitar um convite e invalidar não esperam um congelamento aberto (NFR3.5);
     - os dublês e o repositório com a marca nova;
     - rodar de novo os três testes que falhavam: `u1-income/performance`, `u2-income/performance` e `u1-income/concurrency`.
- [x] **Step 23. Rodar `npm run verify` inteiro** e corrigir o que falhar, sem baixar o piso de 80% nem a meta de nenhuma medida.

## Arquivos da pessoa que o plano muda

Pela regra dos arquivos que já existiam, mudam só estes, cada um porque o trabalho não se faz sem ele:
- `.gitignore` e `.prettierignore` (Step 20): sem `.lighthouseci/` ignorado, o segundo `npm run verify` local falha na formatação sobre os relatórios do primeiro;
- `docs/operacao/observabilidade.md` e `docs/operacao/volta-atras.md` (Step 21): pedidos por NFR7.21 e NFR10.9.

`contract-summary.md` (Step 1) é um registro desta intenção. O resto são arquivos de código, testes e configuração que U4 muda pelo desenho.

## Assumptions

- `app.balance_dirty_log` (Step 22): uma tabela que o desenho não nomeia. O trabalho precisa dela porque a marca de invalidação atualizada em `app.balance_dirty` faz aceitar um convite esperar um congelamento (NFR3.5); com uma linha acrescentada por invalidação, duas invalidações nunca disputam a mesma linha, e o resumo continua sem saldo antigo (NFR9.1, ADR-012).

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
