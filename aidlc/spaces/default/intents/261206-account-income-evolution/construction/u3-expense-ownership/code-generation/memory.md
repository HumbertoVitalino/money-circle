<!-- INVARIANT: examples are single-line HTML comments so a fresh template parses to total=0 (MEMORY_EMPTY). Do NOT un-comment or split across lines. t100 guards this. -->
> This file is kept up to date automatically while the stage runs.

## Interpretations
<!-- example: 2026-05-29T10:14:32Z — chose REST over GraphQL; the consuming team only needs CRUD, revisit if subscriptions land -->
- 2026-12-07T13:10:00Z — `p_answer` usa `confirmed`/`refused` do contrato 12, e não `confirm`/`refuse` como o desenho não funcional escreveu; o resto da assinatura segue o desenho (com `p_kind` e `p_revision`).
- 2026-12-07T13:10:00Z — `getMyShareInputs` segue o contrato 2 (só `rule` e valor, sem cotas da Divisão); o cálculo da parte com as cotas fica em U4, ao contrário do que `performance-design.md` NFR1.23 sugeria.
- 2026-12-07T14:40:00Z — O caso de uso de resposta responde sempre pela linha que a tela mostra (`transaction`), com a revisão dela; a função do banco chega à série ou à compra e ao grupo. Uma ocorrência carrega a revisão da série.
- 2026-12-07T14:40:00Z — Dividida não tem marca na lista do mês; só Só de [nome], aguardando e recusado aparecem, do ponto de vista de quem vê.

## Deviations
<!-- example: 2026-05-29T10:14:32Z — skipped the optional caching layer the stage prose suggested; the dataset is small enough that it adds risk -->
- 2026-12-07T14:40:00Z — `getMyShareInputs` soma no banco por organizador, mês, categoria e regra (NFR1.23); contrato 2, dublê e testes atualizados.
- 2026-12-07T14:40:00Z — Novo `organizersWithSeriesBehind` no repositório de séries: uma consulta para achar os organizadores com série atrasada, em vez de uma por organizador.
- 2026-12-07T14:40:00Z — `u6/constraints.test.ts` agora confere que a ponte converte um `split_mode` fora do domínio em `author`/`individual`, em vez de esperar o erro do check.
- 2026-12-07T14:40:00Z — Novo `e2e/support/ownership.ts`; `addExpense` do apoio de ponta a ponta grava `ownership` e a situação pelo caminho restrito.
- 2026-12-07T14:40:00Z — Usei `npx prettier --write` em 31 arquivos desta unidade, e numa sessão anterior `sed -i`, um script `node` e `rm`/`rmdir`, em vez da ferramenta de edição.
- 2026-12-07T15:12:00Z — NFR1.23: a pessoa decidiu (ec63aad9) que a função restrita para as somas, no padrão de `private.split_expense_total`, entra em U4; U3 fecha sem ela.
- 2026-12-07T15:10:00Z — Revisão 1 do código (READY com um Major): corrigido depois do veredito o remédio de `volta-atras.md` para saídas durante a volta atrás (gravação direta como `postgres` com a marca, em vez de `app.refuse_pending_on_exit`); anotados em `code-summary.md` o 40P01 possível entre edição que reabre e saída (NFR3.15) e `confirmed`/`refused` como regra vigente de `p_answer`.

## Tradeoffs
<!-- example: 2026-05-29T10:14:32Z — picked TDD over BDD this run; the team is unit-first and the domain is well-understood -->
- 2026-12-07T14:40:00Z — Mantive a leitura das somas sob a RLS de `app.transaction` (o desenho aprovado), mesmo custando cerca de 310 ms no banco com o volume de Q1, em vez de criar uma função restrita fora do plano.
- 2026-12-07T14:40:00Z — Mantive `split_mode` nos testes da ponte, da migração e das restrições antigas de U6, porque a coluna e o seu privilégio continuam até uma entrega futura.

## Open questions
<!-- example: 2026-05-29T10:14:32Z — confirm the retention window with compliance before the next stage hardens the schema -->
- 2026-12-07T14:40:00Z — NFR1.23 passou sozinho e no `npm run verify`, mas falhou uma vez (589 ms) numa execução de várias pastas em sequência: incluir no plano uma função restrita para as somas, no padrão de `private.split_expense_total` de U6, ou aceitar o risco até U4?
- 2026-12-07T14:40:00Z — Com o código anterior publicado (volta atrás), a saída de um organizador não recusa os gastos que esperavam a pessoa; confirmar se a correção por migração descrita em `volta-atras.md` basta.
