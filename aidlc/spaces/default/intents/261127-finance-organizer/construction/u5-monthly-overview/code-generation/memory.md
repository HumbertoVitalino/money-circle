<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-03T13:18:27Z — "Outras" da sobra (BR19.4) é achada entre as categorias de despesa ativas por `CategoriesPortV1.orderForQuickRecord(organizerId, "expense", [])`, pois `getCategoryNames` só devolve os ids pedidos; nenhuma operação nova na porta de Categories.
- 2026-12-03T13:18:27Z — `findMonthRange` usa duas buscas laterais por organizador (`limit 1` em cada ponta do `transaction_organizer_list_idx`) em vez de `min/max` agrupado, para o plano nunca virar varredura sequencial.
- 2026-12-03T13:18:27Z — a exportação garante o mês atual de cada organizador antes de `getTransactionMonthRange`, para o intervalo já incluir as ocorrências recorrentes recém-gravadas (BR15.8, BR19.8).
- 2026-12-03T13:33:12Z — a troca de mês do Resumo usa a ação `monthOverviewAction` e `history.pushState` (sem nova renderização no servidor), para os quatro estados de F2 existirem na tela, inclusive a falha com "Tentar de novo" quando a rede cai (NFR9.22); a lista do início troca de mês pelo endereço (`/inicio?mes=`), e as abas Lançamentos e Resumo levam o mês escolhido.
- 2026-12-03T13:33:12Z — o item "Exportar meus dados (CSV)" é um `<form method="post">` que, com JavaScript, busca o arquivo por `fetch` e só o entrega se a resposta for o CSV; o Perfil desenha esse item como formulário pelo id `export`, sem mudar o contrato 8.
- 2026-12-03T13:33:12Z — AC3.1.2 no ponta a ponta grava o gasto com a data 30/11 pelo registro rápido, porque o relógio do servidor não pode ser levado às 23h30; o limite das 23h30 de Brasília é coberto pelo teste de unidade de `month-window` (`resolveMonth` com 02h30 UTC de 01/12).

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-03T13:33:12Z — arquivos fora da lista "Touches" do plano, necessários para ligar o que ele pede: `src/proxy.ts` ("/resumo" como rota protegida), `src/ui-kit/OrganizerTabs/OrganizerTabs.tsx` (mês nas abas), `src/app/(app)/SwitchArea.tsx`, `src/app/(app)/membros/page.tsx` e `src/app/(app)/perfil/page.tsx` (saldos do seletor e item de exportação), `src/app/_server/use-cases.ts` (saldo no mesmo carregamento do início), `e2e/support/overview.ts`, e os testes existentes `src/ui-kit/States/States.test.tsx` e `src/app/(app)/inicio/HomeScreen.test.tsx`, atualizados para a aba e o item novos.
- 2026-12-03T13:33:12Z — `overview.export` escreve a sua linha de registro e a métrica por `reportExport` (em `overview-use-cases.ts`) em vez de `observe`, porque `observe` não leva o campo `count` que o desenho de observabilidade pede; `observe.ts` não foi mudado.
- 2026-12-03T13:33:12Z — o Resumo não tem o botão flutuante (+) de registro rápido; a seção "Por mês, últimos 6" some quando nenhum dos 6 meses tem lançamento, em vez de mostrar um texto que nenhum artefato define.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-03T13:18:27Z — as duas operações novas do Ledger conferem vários ids com uma leitura de `listMyOrganizers` (o `LedgerPortDeps.organizers` passou a pedir também essa operação); com 20 organizadores os saldos caíram de 248 ms para 147 ms e de ~45 para 26 consultas (NFR1.19, NFR10.13).

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
