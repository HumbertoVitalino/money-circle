# Resumo do código — U3 ("de quem é" e confirmação)

**Unidade:** `u3-expense-ownership` · **Branch:** `feature/slice-1-core` (sem commit, sem push e sem PR, como pedido) · **Metodologia:** test-after, estratégia Standard, piso de 80% de linhas.

Os 19 passos do plano foram feitos, em ordem. Cada camada foi implementada e, logo depois, testada e rodada. O resultado do passo 19 está em "Resultado do `npm run verify`": todas as etapas passaram, com 89,43% de linhas. Uma meta de desempenho (NFR1.23) tem pouca folga: passou sozinha e no `verify`, mas falhou uma vez numa execução das pastas de integração em sequência (Desvios, item 1).

## Arquivos por passo

| Passo | Arquivos |
|---|---|
| 1. Contratos | `<record>/inception/contract-design/contract-summary.md` (contratos 2, 8, 11 e 12; depois, a soma por regra em `getMyShareInputs`) |
| 2. Executor de testes | nenhum arquivo; o comando de integração rodou sem testes encontrados, sem mudar configuração |
| 3. Migração | `supabase/migrations/20261207125423_u3_expense_ownership.sql` |
| 4. Esquema Drizzle | `src/platform/db/schema.ts`, `supabase/migrations/meta/20261207125423_snapshot.json`, `supabase/migrations/meta/_journal.json` |
| 5. Testes do banco | `tests/integration/u3-ownership/{trigger,bridge,privileges,answer,exit,split,migration,concurrency}.test.ts`, com o apoio `tests/integration/support/ownership.ts` |
| 6. Repositórios do Ledger | `src/ledger/infrastructure/{transaction-repository,recurring-series-repository,installment-purchase-repository,ledger-errors}.ts` |
| 7. Testes dos repositórios | `tests/integration/u3-ownership/repositories.test.ts` |
| 8. Domínio do Ledger | `src/ledger/domain/ownership.ts`, `src/ledger/domain/ownership-kinds.ts`, `src/ledger/domain/transaction-rules.ts` |
| 9. Testes do domínio | `src/ledger/domain/ownership.test.ts` |
| 10. Porta e casos de uso | `src/ledger/contracts/ledger-port.v2.ts`, `src/ledger/application/{ledger-port,record-transaction,edit-transaction,change-ownership,answer-confirmation,decide-refused,ledger-refused,on-membership-ended}.ts`, `src/platform/events/{registry.ts,catalog.asyncapi.yaml}`, `src/app/_server/income-split-deps.ts`; saem `change-split-mode.ts` e `split-mode.test.ts` |
| 11. Registrador | `src/platform/log/logger.ts` |
| 12. Dublês em memória | `src/testing/in-memory.ts` |
| 13. Testes de casos de uso, plataforma e desempenho | `src/ledger/application/{change-ownership,answer-confirmation,decide-refused,on-membership-ended,ledger-port,record-transaction,category-usage}.test.ts`, `src/income-split/application/read-split.test.ts`, `src/platform/events/catalog.test.ts`, `src/platform/log/logger.test.ts`, `tests/integration/u3-ownership/{equivalence,logs,plans,performance}.test.ts`, com o apoio `tests/integration/support/ownership-volume.ts`; os testes de integração anteriores que gravavam `split_mode` (`tests/integration/support/income-split.ts`, `u1-income/{freeze,month-split,migration,performance}`, `u2-income/{migration,performance}`, `u6/{functions,repositories,server,constraints}`, `u7/deletion`) |
| 14. Handlers e ações | `src/app/(app)/{ledger-handlers,ledger-actions,app-handlers,actions,messages}.ts`, `src/app/_server/{ledger-use-cases,use-cases}.ts` |
| 15. Testes das ações | `src/app/(app)/ledger-handlers.test.ts`, `tests/integration/u3-ownership/server.test.ts` |
| 16. Telas | `src/ui-kit/OwnershipChoice/OwnershipChoice.tsx` (no lugar de `src/ui-kit/SplitMode/`), `src/ui-kit/contracts/extension-points.v1.ts`, `src/ui-kit/registrations/u6.ts`, `src/ui-kit/extension-registry.ts`, `src/ui-kit/QuickAdd/{QuickAdd.tsx,form-context.ts}`, `src/app/(app)/lancamentos/[id]/{EditScreen.tsx,page.tsx}`, `src/app/(app)/inicio/{TransactionList.tsx,HomeScreen.tsx}` |
| 17. Testes das telas | `src/ui-kit/OwnershipChoice/OwnershipChoice.test.tsx`, `src/app/(app)/lancamentos/[id]/EditScreen.test.tsx`, `src/ui-kit/QuickAdd/QuickAdd.test.tsx`, `src/ui-kit/TransactionRow/TransactionRow.test.tsx`, `src/ui-kit/States/States.test.tsx`, `src/app/(app)/inicio/HomeScreen.test.tsx`, `e2e/u3-ownership/{record-member,confirm,refused,reconfirm,exit,keyboard}.spec.ts` com o apoio `e2e/support/ownership.ts`; ajustados `e2e/support/income-split.ts`, `e2e/u6/{split,leave,a11y-keyboard}.spec.ts`, `e2e/u1-income/split.spec.ts`, `e2e/u2-income/split.spec.ts`, `e2e/u7/delete-account.spec.ts` |
| 18. Documentos de operação | `docs/operacao/observabilidade.md`, `docs/operacao/volta-atras.md` |
| 19. `npm run verify` | ver o resultado abaixo; formatação com Prettier de 31 arquivos já escritos |

## Decisões

- **A situação da confirmação é decidida só no banco.** Um gatilho por tabela aplica a ponte com `split_mode`, a revisão e `app.decide_confirmation`; os caminhos restritos (resposta, saída, cópia para ocorrências e parcelas, decisão de recusado) gravam a situação que trazem, com a marca `app.ledger_confirmation_write`. O TypeScript tem a mesma regra em `decideConfirmation`, só para a tela, e o teste de equivalência cobre as 1.040 combinações.
- **Responder pela linha mostrada.** O caso de uso responde sempre como `transaction`, com a revisão que a tela leu; a função chega à série ou à compra e ao grupo que espera a mesma participação (BR5.2).
- **Erros do banco viram resultados.** 22023 → VALIDATION `ownership.memberInvalid`; 42501 → NOT_FOUND (sem revelar o gasto); 40001 → CONFLICT `confirmation.stale` ou `confirmation.answered`, pela dica; 40P01 → CONFLICT. Cada um tem um texto em `messages.ts`.
- **Dividida sem marca.** Na lista do mês, Dividida (o caso comum) e Pessoal não têm marca; as outras marcas saem de `rowMark`, do ponto de vista de quem vê.
- **Somas de "minha parte" no banco.** `getMyShareInputs` devolve uma linha por organizador, mês, categoria e regra, com a soma em centavos inteiros (Desvios, item 2).
- **Garantir o mês numa consulta só.** `getMyShareInputs` acha, numa consulta, os organizadores com série atrasada (`organizersWithSeriesBehind`) e só chama `app.ensure_series_month` para eles, em vez de uma verificação por organizador.
- **Dinheiro e segurança.** Tudo em centavos inteiros; nenhuma tabela nova; as colunas novas ficam sob as políticas de RLS que já existem; `authenticated` só tem `update (ownership, owner_membership_id)`; nenhum serviço, região, segredo ou variável de ambiente novo.

## Desvios e motivos

1. **NFR1.23 (somas de 12 meses em até 400 ms) tem pouca folga.** Com o volume de Q1, a consulta passa por `transaction_organizer_list_idx`, mas a política de RLS de `app.transaction` chama `app.is_active_member` em cada uma das cerca de 32 mil linhas: só a consulta leva cerca de 310 ms no banco (`EXPLAIN ANALYZE`, 128 mil buffers). Rodando sozinho, o teste passou (todas as 7 metas, p95 perto de 350 ms), e passou também dentro do `npm run verify`; numa execução das pastas `u3-ownership`, `u6`, `u1-income`, `u2-income` e `u7/deletion` em sequência, deu 589 ms. A meta não foi baixada. Se a meta falhar no CI, a correção que vejo é a do padrão de U6 (`private.split_expense_total`): uma função restrita que some as linhas da pessoa sem a política por linha. Isso é um objeto de banco novo, fora do plano aprovado, então não o fiz. **Decisão (2026-12-07, ec63aad9):** a função restrita para as somas entra em U4, a unidade que usa essas somas; U3 fecha como está, com o risco anotado até lá.
2. **`getMyShareInputs` devolve somas, não uma linha por gasto.** Para chegar perto de NFR1.23, a consulta soma por organizador, mês, categoria e regra; o contrato 2 (`contract-summary.md` e o comentário de `ShareInputV2`) foi atualizado, e o dublê, o teste da porta, o teste do repositório e o de equivalência passaram a comparar somas. U4 recebe os mesmos campos, só agregados.
3. **`organizersWithSeriesBehind` é um método novo do repositório de séries**, fora da lista do plano, para trocar 11 verificações por uma (Decisões).
4. **Testes que ainda usam `split_mode`.** Além de `bridge.test.ts` e `migration.test.ts`: `tests/integration/support/ownership.ts` (o campo `splitMode` serve aos testes da ponte), `u1-income/migration.test.ts` e `u2-income/migration.test.ts` (voltam a uma estrutura de antes de U3, por isso gravam pelo novo `arrangeLegacyExpense`) e `u6/{constraints,rls}.test.ts` (a coluna e o seu privilégio continuam). Em `u6/constraints.test.ts`, um valor fora do domínio (`half`) não chega mais ao check: a ponte o converte em `author`/`individual`; o teste passou a conferir isso.
5. **O arranjo do teste de desempenho lê a revisão da ocorrência.** A ocorrência copia a revisão da série, que a mudança de "de quem é" no arranjo aumentou; responder com 0 dava `confirmation.stale`. O teste responde com a revisão gravada, como a tela.
6. **Desvios do desenho já registrados na memória do estágio:** a leitura da situação de quem foi nomeado é uma consulta separada (não um `left join`); as listas leem só `app.transaction` (sem o `union all` do desenho); `ownerEnded` entrou no contrato; 42501 numa gravação vira NOT_FOUND; funções de domínio que devolvem valores simples; o dublê da saída não confere a marca de encerramento; a ordem das pendências segue o desenho.
7. **Arquivo novo de apoio**, fora da lista do plano: `e2e/support/ownership.ts`; `addExpense` de `e2e/support/income-split.ts` passou a gravar `ownership` e, para Só de [nome], a situação pelo caminho restrito, e devolve o id.
8. **Regras de ferramenta.** Numa sessão anterior, `contract-summary.md` foi editado por um script `node` e `concurrency.test.ts` por `sed -i`; `rm`/`rmdir` apagaram `change-split-mode.ts`, `split-mode.test.ts` e `src/ui-kit/SplitMode/` (remoções que o plano pede); e `npx prettier --write` formatou 31 arquivos desta unidade. O resultado foi conferido; o resto foi escrito com a ferramenta de edição.
9. **Mensagem `/aidlc --resume`.** Ela chegou durante o trabalho delegado e é um comando da sessão principal; segui o trabalho delegado e não rodei o fluxo.
10. **`p_answer` vale `confirmed`/`refused` (revisão 1 do código).** É a regra vigente, a do contrato 12; `nfr-design/security-design.md` NFR2.14, que escreve `confirm`/`refuse`, fica superado neste ponto.
11. **NFR3.15 pode terminar em 40P01, raramente (revisão 1 do código).** Uma edição comum que reabre um gasto `pending` trava a linha antes de o gatilho pegar a participação nomeada `for share`, enquanto a saída trava a participação `for update` antes das linhas. Se as duas cruzarem, o banco desfaz uma delas com 40P01, que `ledger-errors.ts` traduz em CONFLICT (a pessoa tenta de novo). O "sem impasse" do desenho vale para os pares cobertos por `concurrency.test.ts` (resposta e saída, registro novo e saída), não para esse par, que não tem teste próprio.
12. **Volta atrás com saídas no meio (revisão 1 do código).** O remédio em `docs/operacao/volta-atras.md` foi corrigido: a migração de correção grava a recusa direto, como `postgres` e com a marca ligada, em vez de chamar `app.refuse_pending_on_exit`, que só atende a saída na própria transação.

## Testes por camada

| Camada | Resultado |
|---|---|
| Unidade e componentes (Vitest, `--project unit`) | 1.450 testes em 141 arquivos, todos passando (antes do `verify` e dentro dele) |
| Integração (Vitest contra o Supabase local) | os 88 arquivos passando dentro do `verify`. Antes, nas pastas tocadas (`u3-ownership`, `u6`, `u1-income`, `u2-income`, `u7/deletion`): 369 testes em 48 arquivos, 366 passando; os 2 testes corrigidos (somas por regra e o check de `split_mode`) passaram depois, e o NFR1.23 falhou nessa execução (Desvios, item 1) |
| Ponta a ponta (Playwright, Pixel 7, `pt-BR`, axe) | 72 testes em 44 arquivos, todos passando no `verify`; antes, os 6 arquivos novos de `e2e/u3-ownership/` e os 9 testes ajustados: 15 de 15 na primeira vez, sem repetição |
| Cobertura (`vitest run --coverage`) | linhas 89,43%, instruções 87,30%, ramos 82,93%, funções 87,71% |

Testes novos de U3 (blocos `it`/`test`):

- **Unidade e componentes:** `ownership.test.ts` 27, `OwnershipChoice.test.tsx` 10, `change-ownership.test.ts` 8, `answer-confirmation.test.ts` 7, `decide-refused.test.ts` 7, `on-membership-ended.test.ts` 3; mais os casos de U3 em `ledger-port.test.ts`, `EditScreen.test.tsx` (11), `QuickAdd.test.tsx` (4), `ledger-handlers.test.ts`, `HomeScreen.test.tsx`, `States.test.tsx` e `TransactionRow.test.tsx`.
- **Integração (`tests/integration/u3-ownership/`, 14 arquivos):** trigger 13, answer 12, repositories 12, privileges 9, performance 7, bridge 6, concurrency 6, plans 6, exit 5, migration 5, split 4, equivalence 2, server 2 e logs 1. Somam 90.
- **Ponta a ponta (`e2e/u3-ownership/`):** confirm 2, record-member 1, refused 1, reconfirm 1, exit 1 e keyboard 1. Somam 7.

## Resultado do `npm run verify`

**O Step 19 terminou: todas as etapas do `npm run verify` passaram na primeira execução completa, e a cobertura de linhas ficou em 89,43% (piso de 80%).**

| Etapa | Resultado | Tempo |
|---|---|---|
| 1. Tipos | OK | 16,5 s |
| 2. Lint | OK | 23,1 s |
| 3. Formatação | OK | 12,5 s |
| 4. Unidade | OK | 78,8 s |
| 5. Integração | OK (as 7 metas de desempenho de U3 dentro do alvo) | 609,0 s |
| 6. Ponta a ponta | OK, sem teste instável | 307,2 s |
| 7. Cobertura | OK, sem falta de memória | 664,1 s |

Antes do `verify`: o lint pediu a remoção de dois imports sem uso (`rowOwnership` em `ledger-use-cases.ts` e `OwnershipChoice` em `edit-transaction.ts`), e o Prettier formatou 31 arquivos desta unidade.

## Como cada critério de aceitação é atendido

| Critério | Como é atendido | Onde é provado |
|---|---|---|
| AC2.1.1 | O registro rápido da Casa abre com Dividida marcada | `QuickAdd.test.tsx`, `e2e/u3-ownership/record-member.spec.ts` |
| AC2.1.2 | Dividida entra na Divisão do mês (`ownership = 'split'`), que reparte pela renda | `tests/integration/u3-ownership/split.test.ts` |
| AC2.1.3 | "Só minha" é `full` para quem lançou e `zero` para os outros, sem confirmação | `ownership.test.ts`, `equivalence.test.ts` |
| AC2.1.4 | No Pessoal não há grupo "De quem é" e a escolha é recusada (`ownership.notAllowed`) | `record-transaction.test.ts`, `QuickAdd.test.tsx` |
| AC2.1.5 | Com dois ou mais outros membros, "Só de..." abre a lista deles | `OwnershipChoice.test.tsx` |
| AC2.1.6 | Mudar para Só de [nome] deixa o gasto esperando | `change-ownership.test.ts`, `trigger.test.ts` |
| AC2.2.1 | Esperando, fica fora dos totais e tem a marca "aguardando confirmação" | `repositories.test.ts`, `record-member.spec.ts` |
| AC2.2.2 | Confirmar torna o gasto `full` da pessoa nomeada; a Divisão não o conta | `answer.test.ts`, `e2e/u3-ownership/confirm.spec.ts` |
| AC2.2.3 | Só a pessoa nomeada, ativa, responde; outros recebem NOT_FOUND, também pelo servidor | `answer.test.ts`, `answer-confirmation.test.ts` |
| AC2.2.4 | Não há prazo: nada muda a situação sozinho | `supabase/migrations/20261207125423_u3_expense_ownership.sql` (sem tarefa agendada), `trigger.test.ts` |
| AC2.2.5 | O recusado aparece na lista de recusados de quem lançou e é `zero` | `ledger-port.test.ts`, `confirm.spec.ts` |
| AC2.2.6 | "Dividir" volta o gasto a Dividida e à Divisão | `decide-refused.test.ts`, `e2e/u3-ownership/refused.spec.ts` |
| AC2.2.7 | "Fica só minha" e "Apagar" | `decide-refused.test.ts`, `refused.spec.ts` |
| AC2.3.1 / AC2.3.2 | Mudar valor ou data de um confirmado o reabre; a tela avisa antes | `trigger.test.ts`, `EditScreen.test.tsx`, `e2e/u3-ownership/reconfirm.spec.ts` |
| AC2.3.3 | Mudar só descrição ou categoria não reabre | `trigger.test.ts` |
| AC2.3.4 | A resposta vale para o grupo da compra ou da série | `answer.test.ts`, `performance.test.ts` (25 e 37 linhas) |
| AC3.4.1, AC3.4.3, AC7.1.3 | O painel, a pendência de renda e a exportação são de U4 | `u4-personal-balance` |
| AC3.4.2 | Quem lançou vê "aguardando confirmação de [nome]" | `ownership.test.ts`, `record-member.spec.ts` |
| AC3.4.4 | Todas as marcas são texto, também no nome acessível da linha | `TransactionRow.test.tsx`, axe em `e2e/u3-ownership/*` |
| AC7.1.1 / AC7.1.2 | As leituras da porta trazem só o que é da pessoa; não membro não lê | `repositories.test.ts`, `privileges.test.ts` |
| AC7.1.4 | Os registros levam só o código e o resultado | `tests/integration/u3-ownership/logs.test.ts`, `logger.test.ts` |

## O que ficou de fora

- O painel de pendências, o saldo pessoal com as cotas e a exportação (U4); o estado "locked" do `OwnershipChoice` (U7); o mês da fatura em `ShareInputV2.month` (U5).
- A remoção de `split_mode` e da ponte, numa entrega futura, depois que a volta atrás deixar de ser necessária.
- A função restrita para as somas de "minha parte" (Desvios, item 1), que depende da sua decisão.
