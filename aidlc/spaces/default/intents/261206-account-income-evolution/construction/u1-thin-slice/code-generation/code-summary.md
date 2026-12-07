# Resumo do código — U1 (fatia fina: renda do perfil na Divisão)

Os 31 passos do plano aprovado foram construídos. A lista completa de caminhos está em `source-manifest.json`, e a ligação de cada requisito ao código, em `traceability.json`.

## Arquivos

**Criados:**
- Migração `supabase/migrations/20261206151733_u1_income_profile.sql` e o snapshot `supabase/migrations/meta/20261206151733_snapshot.json`.
- Módulo `src/personal-income/`:
  - `domain/income-source.ts`;
  - `application/personal-income-port.ts` e `application/on-account-deleted.ts`;
  - `contracts/personal-income-port.v1.ts`;
  - `infrastructure/income-source-repository.ts`;
  - os testes de cada um.
- `src/ledger/contracts/ledger-port.v2.ts` e `src/app/_server/personal-income-use-cases.ts`.
- Tela Perfil > Rendimentos em `src/app/(app)/perfil/rendimentos/`:
  - `page`, `loading`, `error`;
  - `actions`, `income-source-handlers`;
  - `IncomeSourcesScreen`;
  - com os testes.
- Componentes `src/ui-kit/IncomeSourceForm/`, `src/ui-kit/IncomeSourceList/` e `src/ui-kit/SplitPanel/SplitConsent.tsx`.
- Testes de integração em `tests/integration/u1-income/`: `concurrency`, `equivalence`, `events`, `freeze`, `logs`, `migration`, `month-split`, `performance`, `privileges`, `repositories`, `rls`, `server`.
- Ponta a ponta em `e2e/u1-income/`: `sources`, `split`, `quick-add`.

**Removidos:**
- `src/income-split/infrastructure/income-repository.ts` e `src/ledger/contracts/ledger-port.v1.ts`.
- `src/ui-kit/IncomeDialog/` e `src/ui-kit/PendingIncomeBanner/`.
- `tests/integration/u6/freeze.test.ts`, substituído por `tests/integration/u1-income/freeze.test.ts`.
- `e2e/u6/income.spec.ts`.

**Modificados:**
- IncomeSplit: consentimento, leitura e domínio.
- Ledger e Categories: só gastos.
- MonthlyOverview: CSV e janela de meses sem entradas.
- `src/organizers/application/scope.ts`.
- Plataforma:
  - `schema.ts`;
  - catálogo e registro de eventos;
  - `logger.ts`, com o prefixo `income_source`.
- `src/shared-kernel/money.ts`, `src/shared-kernel/amount-input.ts` e os dublês de `src/testing/`.
- Telas: Divisão, Início, Edição, Categorias e Resumo.
- Componentes `BalanceCard`, `MonthlyBars`, `QuickAdd`, `SplitPanel` e `TransactionRow`.
- Os testes de integração e ponta a ponta das unidades da primeira entrega que usavam a renda por vínculo.
- Fora do código:
  - `e2e/homologacao/entrega.spec.ts`;
  - `scripts/check-auth-config.mjs` e o teste dele;
  - `.github/pull_request_template.md`;
  - `docs/operacao/ambientes.md`, `backup.md`, `observabilidade.md` e `volta-atras.md`.

## Decisões de implementação

- **Trava por pessoa:** `select ... from app.user_profile ... for no key update`, na ordem `auth.users`, vínculo e perfis por id crescente. Sem a linha do perfil, a escrita de fonte falha com `42501`.
- **Rendas no banco:** são lidas só por `app.person_month_incomes`, interna, `security definer` e sem `execute` para nenhum papel. A Divisão soma só a renda de quem consentiu.
- **Congelamento:**
  - os três casos de BR2.7 e as recusas (a) a (d) com 42501, além do 22023;
  - meses candidatos do mês de criação do organizador até o mês atual, só com total dividido;
  - a marca de cada vínculo é `app.membership_end.m<id sem hífens>`.
- **Ordem de `AccountDeleted`:** Organizers antes de PersonalIncome, conferida por `bus.subscribersOf`.
- **Esquema `app` exposto:** `scripts/check-auth-config.mjs` lê `GET /v1/projects/<ref>/postgrest` e falha se `db_schema` incluir `app`.
- **Conferência de homologação:** abre Perfil > Rendimentos e confere `income-sources-title` antes de gravar o cookie do Lighthouse.

## Testes

| Execução | Resultado |
|---|---|
| `npx tsc --noEmit -p .` | sem erros |
| `npx eslint --max-warnings=0 .` | sem avisos |
| `npx prettier --check .` | OK, na última execução do `npm run verify` |
| `npx vitest run --project unit` | 132 arquivos, 1102 testes passaram |
| `npx vitest run --project integration` | 59 arquivos, 527 testes passaram (dentro do `npm run verify`) |
| `npx playwright test` (suíte inteira) | 59 passaram em 3,4 min |
| `npx vitest run --coverage` | 191 arquivos, 1629 testes passaram; linhas 88,36%, ramos 81,79%, funções 86,65%, instruções 86,18% (piso de 80% de linhas mantido) |
| `node --test scripts/check-auth-config.test.mjs scripts/apply-auth-config.test.mjs` | 25 passaram |

Todas as etapas do `npm run verify` passaram, mas não numa execução única: a etapa ponta a ponta do `verify` não conseguiu subir o `next build` por falta de memória na máquina. Depois, a suíte ponta a ponta e a cobertura rodaram separadas, com os mesmos comandos do `verify`, e passaram.

Desempenho (`tests/integration/u1-income/performance.test.ts`, p95 de 100 medidas):

| Meta | Limite |
|---|---|
| NFR1.1 (`month_split`) | abaixo de 400 ms |
| NFR1.2 (lista de fontes) | abaixo de 300 ms |
| NFR1.3 (cada escrita) | abaixo de 300 ms |
| NFR1.4 (congelamento com 10 membros e 36 meses) | abaixo de 1 s |
| NFR1.7 (instruções do congelamento) | até 10, ver o desvio 1 |

## Testes escritos e não executados nesta etapa

- **`e2e/homologacao/entrega.spec.ts`:** só roda com `E2E_BASE_URL`, pelo `deliver.yml` depois do merge em `develop`.
- **Conferência do esquema `app` contra a API de gestão real do Supabase:** testada só com `fetch` simulado. A chamada real acontece na parte "migrar" do `deliver.yml`.

## Desvios do plano

1. **NFR1.7, a contagem de instruções.** A contagem deixa de fora as conferências de chave estrangeira que o Postgres roda para cada linha gravada (`SELECT … FOR KEY SHARE`). Essas conferências crescem com o número de meses e de membros. Sem elas, a função faz 10 instruções, o mesmo número com 3 e com 36 meses e com 2 e com 10 membros.
   - O teste confere o teto de 10 da NFR, mais estrito que o teto de 20 do plano.
   - O teste também confere que as conferências de chave existem e crescem.
   - A pessoa confirmou essa leitura de "instruções": só as da função, com o teto de 10 (resposta NFR1.7 A).
2. **`splitProportionally`** ficou em `src/shared-kernel/money.ts`, onde já estava, e não num arquivo `split-proportionally.ts`. O teste continua em `src/shared-kernel/split-proportionally.test.ts`.
3. **Item Rendimentos do Perfil:** entrou pelo registro `src/ui-kit/registrations/u1.ts`, que é de onde `AccountItems.tsx` lê os itens.
4. **`eslint.config.mjs` não mudou:** a regra de acesso ao banco já vale para todo `src/`.
5. **Telas só com gastos:**
   - o registro rápido tem o título "Novo gasto";
   - o campo `kind` do formulário ficou, sempre `"expense"`;
   - `BalanceCard` e `MonthlyBars` mostram só gastos até a U4, e o saldo do organizador passa a ser menos os gastos;
   - o CSV mantém a coluna "Tipo", sempre "Saída".
6. **Recusa de entrada:** o schema do registro ainda aceita `kind: "income"`, e o domínio recusa com `kind.expenseOnly`. `e2e/u1-income/quick-add.spec.ts` prova a recusa reescrevendo o corpo da ação.
7. **Estado da Divisão:** `no-income` aparece antes de `no-consent` quando faltam os dois.
8. **Montagem dos textos:**
   - o texto "Falta …" de quem falta é composto na tela a partir dos motivos;
   - `consentText` é montado na tela.
9. **Dublê em memória:** a trava é uma conferência do perfil, e o congelamento não aplica o limite do mês de criação do organizador. O limite é coberto pelos testes de integração.
10. **Mês futuro:** a parte "abril não mostra" de AC1.1.5 não tem teste ponta a ponta, porque um mês futuro não é navegável. Ela está coberta em unidade e integração.
11. **Ajudante `sharedOrganizer`:** ganhou o parâmetro `since` nos testes ponta a ponta, porque o congelamento só olha os meses desde a criação do organizador (NFR1.8).
12. **Tempo da U2:** o teste NFR1.5 de `tests/integration/u2/usage.test.ts` falhou uma vez com a máquina carregada (378 ms contra 300). Passou sozinho e no `verify`. A meta não mudou.
13. **Volume de fundo no teste de plano (NFR1.6).** No volume do critério (10 membros, 20 fontes cada, 24 valores por fonte), a tabela de fontes tem 200 linhas em 3 páginas. Nesse tamanho, o Postgres prefere ler a tabela inteira, porque gasta menos. Por escolha da pessoa (resposta NFR1.6 A), `tests/integration/u1-income/plans.test.ts` acrescenta 1.000 outras pessoas fora do organizador, com 4 fontes de 12 valores cada, como num banco de verdade. O critério não mudou: nenhuma leitura sequencial em `income_source` nem em `income_source_amount`. Não foi usado `enable_seqscan` e não foi criado índice novo.

## Correções da primeira revisão

- **R-01, contrato 15.** `app.delete_my_income_on_account_deletion()` foi criada na migração de U1:
  - é `security definer` com `search_path = ''` e devolve `void`;
  - recusa com 42501 sem `app.account_deleting` ligado na transação;
  - apaga só os valores e as fontes de `auth.uid()`;
  - só `authenticated` pode executá-la.

  A reação a `AccountDeleted` (`income-source-repository.ts`, `deleteAllMine`) toma a trava da pessoa e chama a função. O dublê em memória recusa sem a marca. Os testes estão em `tests/integration/u1-income/events.test.ts` e `privileges.test.ts`.
- **R-02, NFR1.6.**
  - Teste novo: `tests/integration/u1-income/plans.test.ts`, com 7 casos, sem leitura sequencial nas tabelas de fontes e de valores para `app.person_month_incomes`, a lista de fontes, os valores da lista e o valor em vigor.
  - O teste achou um defeito real, já corrigido: a lista de valores lia a chave inteira de `income_source_amount` e deixava a RLS filtrar. Agora ela parte das fontes da pessoa.
  - O ajudante `explainOf` foi para `tests/integration/support/explain.ts`, e u4 e u5 passaram a importá-lo.
- **R-03.** O passo 10 da migração é `drop table app.monthly_income` sem `CASCADE`.
- **Execuções depois das correções:**
  - `npx vitest run --project integration tests/integration/u1-income`: 13 arquivos e 96 testes passaram;
  - `npx vitest run --project unit src/personal-income src/income-split src/account`: 225 testes passaram;
  - `npx vitest run --project integration` com u4/repositories e u5/ledger-reads: passaram;
  - `tsc`, `eslint` e `prettier` limpos.

  A suíte ponta a ponta e a cobertura não rodaram de novo depois das correções. As correções mexem só na migração, no repositório de fontes, nos dublês e nos testes de integração, e o Build and Test roda a suíte inteira.
