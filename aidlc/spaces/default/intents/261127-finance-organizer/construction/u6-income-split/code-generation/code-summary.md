# Resumo do Código — U6 Divisão proporcional à renda (`u6-income-split`)

## O que foi construído

- **Aba Divisão (T8)** em `/divisao`, com o mês na URL: renda do mês, sugestão do mês anterior, escolha de visibilidade ("só a proporção" ou "o valor"), consentimento, cotas exatas em centavos, quem ainda falta informar e meses congelados.
- **Marca "Dividida / Individual"** no registro rápido (T4), na edição (T6), em séries e parcelas, e na lista do mês. "Dividida" vem marcada por padrão em organizador compartilhado com 2 ou mais membros ativos (BR20.7).
- **Congelamento e limpezas:** quando um membro sai ou é removido, os meses fechados ficam congelados com as cotas daquele momento (BR20.9). A renda e a preferência da participação encerrada são apagadas. `OrganizerDeleted` apaga tudo da U6 no organizador (BR20.13).

## Arquivos criados ou alterados

**Domínio, casos de uso e infraestrutura**
- `src/income-split/` (novo): `domain/` (renda, estado do mês), `application/` (informar e alterar renda, visibilidade e retirada do consentimento, leitura da Divisão, assinantes de `MembershipEnded` e `OrganizerDeleted`), `infrastructure/` (rendas, preferências, chamadas às funções restritas).
- `src/shared-kernel/money.ts`: `splitProportionally` com `BigInt`, sobra centavo a centavo na maior proporção e, no empate, no `reportedAt` mais antigo; proporção em centésimos de ponto percentual.
- `src/ledger/`: `split_mode` no registro, na edição, nas séries e nas parcelas; `change-split-mode.ts`; `TransactionViewV1.splitMode`; `getSplitExpensesTotal`; os três repositórios do Ledger.
- `src/platform/`: tabelas e colunas novas em `db/schema.ts`; assinantes "IncomeSplit (U6)" em `events/registry.ts`; prefixos `split` e `income` em `log/logger.ts`.
- `src/testing/in-memory.ts` e `src/testing/income-split-harness.ts`.

**Banco**
- `supabase/migrations/20261203200843_u6_income_split.sql` (gerada) e `supabase/migrations/20261203200900_u6_income_split_security.sql` (escrita à mão): Row Level Security ligado e forçado nas quatro tabelas novas (`monthly_income`, `income_sharing_settings`, `split_snapshot`, `split_snapshot_share`), privilégios por coluna, `private.split_expense_total`, as funções restritas `app.month_split`, `app.freeze_split_on_exit`, `app.withdraw_income_consent` e `app.delete_organizer_income_split`, e o gatilho que recusa renda em mês congelado.

**Servidor e telas**
- `src/app/_server/income-split-deps.ts`, `income-split-use-cases.ts`, `ledger-use-cases.ts`.
- `src/app/(app)/split-actions.ts`, `split-handlers.ts`, `ledger-actions.ts`, `ledger-handlers.ts`.
- `src/app/(app)/divisao/` (página, carregamento, erro, `SplitScreen.tsx`).
- `src/app/(app)/lancamentos/[id]/EditScreen.tsx`, `src/app/(app)/inicio/HomeScreen.tsx`, `TransactionList.tsx`.
- `src/ui-kit/IncomeDialog/`, `SplitPanel/`, `SplitMode/`, `PendingIncomeBanner/`, `TransactionRow/`, `registrations/u6.ts`, `extension-registry.ts`.

**Testes**
- Unidade e componentes: `src/income-split/**/*.test.ts`, `src/shared-kernel/split-proportionally.test.ts`, `src/ledger/application/split-mode.test.ts`, `src/ui-kit/IncomeDialog/IncomeDialog.test.tsx`, `src/ui-kit/SplitPanel/SplitPanel.test.tsx`, `src/ui-kit/SplitMode/SplitModeSection.test.tsx`, `src/app/(app)/divisao/SplitScreen.test.tsx` (novo, 8 testes), blocos novos em `EditScreen.test.tsx` (3 testes, seção da marca em T6) e `HomeScreen.test.tsx` (2 testes, faixa de renda pendente, aba e marca), e os ajustes em `bus.test.ts`, `catalog.test.ts`, `logger.test.ts` e `ledger-handlers.test.ts`.
- Integração: `tests/integration/u6/` (`rls`, `functions`, `freeze`, `constraints`, `repositories`, `events`, `server`) e o apoio `tests/integration/support/income-split.ts`.
- Ponta a ponta: `e2e/u6/income.spec.ts`, `split.spec.ts`, `leave.spec.ts`, `a11y-keyboard.spec.ts` e o apoio `e2e/support/income-split.ts`.

**Documentação**
- `docs/operacao/observabilidade.md`: os seis códigos da U6, o que aparece quando o congelamento falha, a consulta diária da U6 (`p95_divisao_ms`, `p95_renda_ms`, `congelamentos`, `erros_u6`), três indicadores novos e a consulta da métrica de sucesso (NFR13.14, BR20.14), rodada pelo dono do banco.

## Decisões principais

- **Total dividido para o congelamento:** `private.split_expense_total` sem `EXECUTE` para `authenticated`; só as funções restritas do mesmo dono a chamam. A porta `getSplitExpensesTotal` continua uma consulta normal sob Row Level Security.
- **Quem dispara o congelamento:** `app.freeze_split_on_exit` só age sobre participação encerrada na mesma transação (`status = 'ended'`, `ended_at = now()`); repetir não tem efeito.
- **Concorrência:** gatilho `BEFORE INSERT OR UPDATE` em `monthly_income` recusa renda em mês já congelado, inclusive a alteração que esperou uma trava.
- **Dinheiro:** rendas, cotas e totais sempre em inteiros de centavos; nada de ponto flutuante.
- **Dados de teste nos e2e:** organizadores e rendas são montados pelo dono das migrações, como nas specs da U4 e da U5; as ações que os critérios testam (informar a renda, marcar Individual, sair) passam pela interface real.
- **Dedução com 3 ou mais membros:** com a própria renda, a própria proporção e a cota alheia, qualquer membro pode estimar a soma das rendas dos outros; com 2 pessoas isso revela a renda do outro, e o aviso de BR20.5 cobre esse caso. Com 3 ou mais, só a soma das rendas dos outros é dedutível, nunca a renda de cada um.
- **Sem novos elementos de dados além dos do plano e sem dependências novas.**

## Cobertura de testes

- Unidade: `npx vitest run --project unit`: 92 arquivos, 763 testes passaram.
- Componentes e telas da U6: 8 arquivos, 81 testes passaram.
- Integração: 39 arquivos, 379 testes passaram (dentro do `npm run verify`).
- Ponta a ponta: `npx playwright test e2e/u6 e2e/u1/minimal-path.spec.ts e2e/u4/record.spec.ts`: 10 de 10 passaram (NFR2.5).
- Tipos (`tsc --noEmit`), ESLint e `prettier --check .`: sem erros.
- O piso de 80% de cobertura de linhas é medido pela etapa de Build e Test na suíte inteira do projeto.

## Testes escritos mas não executados nesta etapa

- **A suíte ponta a ponta inteira (U1 a U6) e a etapa de cobertura do `npm run verify`.** A última execução do `npm run verify` passou por tipos, lint, formatação, unidade e integração, mas o servidor web do Playwright (`npm run build && npm run start`) não subiu, e o processo foi parado por falta de memória na máquina. Por isso o e2e completo e o piso de 80% (NFR11.9) não foram verificados aqui. Você escolheu deixar essa verificação para a etapa de Build e Test, e a tarefa "Rodar `npm run verify` inteiro" do Step 14 ficou desmarcada no plano.

## Desvios do plano

- **Correção de foco em `SplitScreen.tsx`** (código do Step 12), feita no Step 13: o teste de teclado (NFR8.6) mostrou que o foco se perdia depois de salvar a renda e de retirar o consentimento. `load(month, refresh)` agora relê o mês sem desmontar o cartão, e o foco vai para "Informar" depois da retirada.
- **Ajustes fora dos arquivos da U6 para o `npm run verify` passar:** o mock de `changeSplitModeFor` e a rota `transaction.split_mode` em `src/app/(app)/ledger-handlers.test.ts`; e, em `tests/integration/u1/rls.test.ts`, o catálogo de tabelas de `app` com as quatro tabelas da U6 (`monthly_income` e `income_sharing_settings` em `LATER_APP_TABLES`; `split_snapshot` e `split_snapshot_share` na nova lista `READ_ONLY_APP_TABLES`, que exige só a política SELECT).
- **Formatação:** quebras de linha do Prettier aplicadas à mão em 21 arquivos dos Steps 1–12, sem mudança de lógica.
- **Testes de componente da tarefa 39:** feitos estendendo os testes existentes (IncomeDialog, SplitPanel com a faixa, SplitModeSection) e acrescentando os da tela `/divisao`, da seção em T6 e da faixa no início, em vez de criar arquivos duplicados.
