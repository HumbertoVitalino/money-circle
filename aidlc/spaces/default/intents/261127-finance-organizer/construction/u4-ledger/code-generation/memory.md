<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-03T02:43:42Z — `created_at` em `recurring_series` e `installment_purchase` tratado como coluna técnica da regra de desfazer (BR14.4), não como elemento novo sem origem; por isso o plano não tem seção de suposições nem linha `Adds:`.
- 2026-12-03T02:43:42Z — rotas escolhidas: `/lancamentos/[id]` (T6), `/perfil/cartoes` (T9), `/perfil/recorrentes` (T11); os mockups não fixam caminhos.
- 2026-12-03T03:13:14Z — `installment_purchase.kind` (constante `expense`, com restrição) tratado como parte da chave composta de categoria de despesa que o plano pede ("chave composta de despesa"): sem ela a chave estrangeira para `category(organizer_id, id, kind)` não existe.
- 2026-12-03T03:13:14Z — meses (`start_month`, `end_month`, `last_materialized_month`, `occurrence_month`, `first_installment_month`) gravados como texto `YYYY-MM` com restrição de formato, o mesmo `MonthRef` do código; comparações por texto mantêm a ordem dos meses.
- 2026-12-03T03:13:14Z — a regra "só o dono do cartão novo troca o cartão" de `installment_purchase` é garantida por um gatilho `SECURITY INVOKER` (`app.check_purchase_card_change`), porque uma política não distingue a linha antiga da nova; o esvaziamento por `on delete set null` só passa com a marca de exclusão da conta.
- 2026-12-03T03:13:14Z — a política de inserção de `installment_purchase` também confere que `closing_day_used` é o dia de fechamento do cartão (BR17.2), além de cartão ativo da própria pessoa.
- 2026-12-03T03:13:14Z — `app.write_installments` recalcula e grava `first_installment_month` a partir de `purchased_on` e `closing_day_used`, para a coluna nunca divergir da regra de BR17.2 feita no banco.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-03T02:43:42Z — marca de exclusão da conta segue o código da U3 (`on` + `auth.uid()`), não o texto do security-design ("igual à própria pessoa"); manter um único padrão entre as funções restritas.
- 2026-12-03T02:43:42Z — `app.delete_organizer_categories` (U2) é recriada na migração da U4 para adiar também as chaves de categoria de `recurring_series` e `installment_purchase`; sem isso, a reação de Categories falharia antes da do Ledger.
- 2026-12-03T02:43:42Z — o assinante de `AccountDeleted` mantém o nome "Ledger (U4)" do catálogo, mas o código fica em `src/account/` porque os cartões são de Account (ADR-006).
- 2026-12-03T03:13:14Z — "este e os próximos" (BR15.4) altera a própria série a partir do mês editado (valor, categoria, descrição e dia) e regrava as ocorrências daquele mês em diante, sem encerrar a série e criar outra. Motivo: as regras de acesso diretas de `security-design.md` só deixam inserir série com a própria participação como autora e não deixam mudar `recurring_series_id` de um lançamento, e o plano lista só quatro funções restritas; criar a série nova "com a mesma autora" e mover as ocorrências exigiria uma quinta função restrita. O resultado visível de AC2.10.1 é o mesmo (meses anteriores intactos; mesma autora, mesmo fim e mesmo último mês gravado), e por isso entrou o privilégio de alterar `day_of_month` em `recurring_series`. A lista T11 mostra a série com o início original.
- 2026-12-03T03:13:14Z — teste da U1 `tests/integration/u1/rls.test.ts` ajustado: conta as três tabelas novas e passa a esperar que um não membro altere e apague zero lançamentos (antes: sem privilégio), porque a U4 abre alterar e apagar a membros ativos (BR14.5, BR14.6).
- 2026-12-03T03:13:14Z — `tests/integration/u4/repositories.test.ts` põe 30.000 lançamentos de outro organizador e espalha os 10.000 do organizador em três anos, para o plano de consulta medir um banco com várias pessoas; com os 10.000 concentrados em sete meses, a janela de 6 meses cobria quase a tabela inteira e o planejador escolhia a leitura sequencial.
- 2026-12-03T07:32:47Z — o registro passa a ser medido como `transaction.record` (NFR13.11) no lugar de `action:recordTransaction`; o teste `tests/integration/u1/server.test.ts` e a consulta de p95 em `docs/operacao/observabilidade.md` foram ajustados (a consulta aceita os dois nomes, para o histórico).
- 2026-12-03T07:32:47Z — a mensagem de falha de rede do registro rápido passou a ser a de BR14.7 ("Não foi possível salvar. Seu lançamento continua aqui.") com o botão "Tentar de novo"; o teste de componente da U1 em `QuickAdd.test.tsx` foi ajustado. O botão principal continua "Registrar", como o teste ponta a ponta da U1 espera.
- 2026-12-03T07:32:47Z — `src/ui-kit/States/States.test.tsx` (U1) ajustado para os itens de Perfil da U4; `ConfirmDialog` e `Toast` ganharam props opcionais (`cancelLabel`, `children`, `action`) sem mudar o comportamento existente; `/lancamentos` entrou na lista de prefixos protegidos de `src/proxy.ts`.
- 2026-12-03T07:32:47Z — "Encerrar a partir de…" (T11) abre um diálogo de confirmação com o seletor de mês na própria lista, em vez de uma tela de edição do recorrente; mudar valores continua pela edição da ocorrência ("Este e os próximos").
- 2026-12-03T07:32:47Z — `getCardClosingDay` responde NOT_FOUND também para cartão arquivado da própria pessoa: compras novas e trocas de cartão só usam cartões ativos (BR16.3); a compra existente guarda o dia que usou. A forma do contrato não mudou.
- 2026-12-03T07:32:47Z — `getMonthlyTotals` e a exportação recusam intervalos de 120 meses ou mais (`range.tooLong`), validação de entrada na fronteira para não montar listas enormes.

- 2026-12-03T07:32:47Z — a lista do mês continua uma consulta só de `transaction` (NFR1.14 e o teste de plano da U1); o "N" de "n/N" vem depois, numa leitura de `installment_purchase` por chave primária só das compras da página.
- 2026-12-03T07:32:47Z — a linha da lista virou link para a edição (T6) e tira o nome do que mostra mais o valor por extenso escondido para leitor de tela, sem `aria-label`: o axe da U1 (`label-content-name-mismatch`, WCAG 2.5.3) recusava um rótulo diferente do texto visível. A linha sem endereço continua igual à da U1.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-03T07:32:47Z — `createLedgerPort` aceita o repositório de séries como opcional (sem ele, o organizador é lido como sem séries), para os usos da U2 e da U3 que só contam lançamentos continuarem sem mudança; as composições do servidor sempre passam as séries.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
