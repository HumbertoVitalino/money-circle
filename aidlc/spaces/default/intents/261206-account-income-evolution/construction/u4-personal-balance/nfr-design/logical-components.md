# Componentes lógicos — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- os cinco desenhos desta etapa;
- `functional-spec.md` de U4 ("Mudanças nos contratos");
- contratos 1, 2, 3, 4, 5, 11, 15 e 16 de `contract-summary`;
- a resposta Q1 de `nfr-design-questions.md`.

U4 cria um módulo de domínio novo, o PersonalBalance (`src/personal-balance/`, com o esqueleto `domain/`, `application/`, `infrastructure/` e `contracts/`), duas tabelas e uma coluna. Ele também muda o Organizers (a tabela de saídas), o Ledger e o IncomeSplit (leituras por intervalo) e as telas. Nenhum serviço novo.

## Inventário

| Componente | Onde | O que muda em U4 | Domínio de falha |
|---|---|---|---|
| Domínio do PersonalBalance | `src/personal-balance/domain/` | `computeMonthBalances`, `distributeShare` (BR3.6), a conferência das quatro somas, `categoryKey` (NFR8.9) e as situações de BR3.2 e BR3.3. | Puro; falha só em teste. |
| Casos de uso do PersonalBalance | `src/personal-balance/application/` | `setStartingWealth`, `getStartingWealth`, `getMonthBalance`, `getMyMonthBreakdown`, `getMyMonthExpenses`, `getMyOrganizerShare` e `onAccountDeletedPersonalBalance`. | Transação da ação; a exclusão fica na transação de `AccountDeleted`. |
| Repositório do PersonalBalance | `src/personal-balance/infrastructure/` | Leitura de `app.starting_wealth` e chamadas a `app.set_my_starting_wealth` e à função de exclusão. | Banco. |
| Porta do PersonalBalance | `src/personal-balance/contracts/` (`PersonalBalancePortV1`) | Contrato 5, lido pela WebApp. | Mesma do repositório. |
| Banco do PersonalBalance | migração de U4 | `app.starting_wealth` com RLS forçada e o gatilho de imutabilidade; `app.set_my_starting_wealth`; `app.delete_my_starting_wealth_on_account_deletion`. | Banco. |
| Organizers | `src/organizers/` e migração de U4 | `app.membership_exit` com RLS forçada e índice; `app.end_membership` recriada (grava a saída antes de apagar `person_id`); `private.my_membership_windows`; `app.delete_my_membership_exits_on_account_deletion` e o passo (5) da reação a `AccountDeleted`. | Banco, dentro da transação da saída ou da exclusão. |
| Ledger | `src/ledger/` e migração de U4 | `app.my_share_inputs` no lugar da consulta sob RLS de `buildShareInputsQuery`; `outsideTotalCents` em `getMonthExpenseTotals`; `listMyMonthExpenses`. | Banco. |
| IncomeSplit | `src/income-split/` e migração de U4 | `app.my_month_splits` e `app.my_left_month_splits`; `getMyShares` e `listWaitingSplits(from, to)` em `IncomeSplitPortV1`, com o tipo `MySplitShareV1` sem renda. | Banco; `app.month_split` continua a única leitura de renda. |
| PersonalIncome | `src/personal-income/` | `getMonthlyIncomeTotals(from, to)`, a consulta agrupada de U1 e U2. | Banco. |
| Perfil | migração de U4 | A coluna `welcome_deferred_at`, `app.defer_my_welcome` e o gatilho `user_profile_welcome_once`. | Banco. |
| Telas | `src/app/(app)/` e `src/ui-kit/` | Boas-vindas, patrimônio em Perfil > Rendimentos, painel com os cinco blocos (cada um com `Suspense` e `BlockErrorBoundary`), lista do mês, Pendências e topo do organizador. As ações `setStartingWealth` e `deferWelcome`. | Navegador e ação do servidor; um bloco falha sozinho. |
| Barramento de eventos | `src/platform/events/` | Um assinante novo de `AccountDeleted` (PersonalBalance), depois do PersonalIncome, e o passo novo do Organizers, registrados em `catalog.asyncapi.yaml`. O teste de ordem cresce. | Em processo e síncrono. |
| Registrador | `src/platform/log/` | Quatro prefixos de rota e quatro campos com validação. | Nenhum novo. |
| Dublês em memória | `src/testing/in-memory.ts` | As duas tabelas, a coluna, as saídas gravadas pelo `endMembership` do dublê e as quatro leituras novas. | Só teste. |
| Semente de homologação | `scripts/seed-dashboard-reference.mjs` e `deliver.yml` | O passo idempotente antes do Lighthouse. | A conferência de homologação. |
| Documentos de operação | `docs/operacao/` | `observabilidade.md` e `volta-atras.md`. | — |

## Raio de impacto

- **A saída do organizador** (`app.end_membership`) passa a gravar uma linha a mais. Uma falha nessa gravação desfaz a saída inteira, como já acontece com os assinantes de `MembershipEnded`. O teste de migração roda os testes de saída de U1 a U3 sobre a função recriada.
- **A exclusão de conta** ganha dois passos. Uma falha em qualquer um desfaz a exclusão inteira (NFR3.33), e uma linha que sobrar faz a exclusão do perfil falhar pelas chaves sem cascata, em vez de deixar dado da pessoa para trás.
- **A leitura das somas do Ledger** troca a consulta sob RLS por `app.my_share_inputs`. Um erro no limite das janelas mostraria somas que não são da pessoa; por isso os testes de NFR2.23 e NFR2.24 rodam por papel e por não membro, e o de equivalência (NFR8.8) compara com os dublês. O topo do organizador e a Divisão de hoje não usam essa leitura.
- **A Divisão de hoje** (`app.month_split`) não muda. As funções de intervalo só a chamam, então um erro nelas afeta o painel e as Pendências, não a tela da Divisão.
- **O painel** depende do cálculo do mês. Uma falha nele derruba os blocos de saldo, organizador e categoria juntos, mas não a lista do mês nem as Pendências (NFR3.32).
- **O código anterior**, depois de uma volta atrás, ignora as tabelas e as funções novas (NFR10.9).

## Recursos compartilhados

- `app.transaction`, lida por `app.my_share_inputs`, pela lista do mês e pelas Pendências, sempre por `transaction_organizer_list_idx` ou pelos índices parciais de U3.
- `app.membership` e `app.membership_exit`, lidas por `private.my_membership_windows` para as duas funções restritas de leitura.
- O snapshot da Divisão (`app.split_snapshot` e `app.split_snapshot_share`), só lido por `app.my_left_month_splits`.
- A conexão única de cada instância da Vercel, que as leituras do painel usam em sequência (`performance-design.md`).
- A marca `app.membership_end.m<id>` de U1, que continua só da transação, e a configuração `app.account_deleting`, que as funções de exclusão conferem.
- O papel `postgres`, dono de todas as funções novas.
