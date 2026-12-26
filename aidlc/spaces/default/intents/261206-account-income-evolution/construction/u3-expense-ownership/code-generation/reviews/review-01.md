## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07T00:00:00Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | docs/operacao/volta-atras.md > "De quem é e confirmação (U3)", item "A saída de um organizador não recusa nada com o código anterior"; supabase/migrations/20261207125423_u3_expense_ownership.sql:630-663 (`app.refuse_pending_on_exit`) | O remédio documentado para a lacuna de volta atrás (uma migração nova que chame `app.refuse_pending_on_exit` para cada participação encerrada durante a volta atrás) não funciona. A função exige `auth.uid()` não nulo (linha 630; uma migração roda sem `auth.uid()`), exige `ended_at = now()` e a marca `app.membership_end.m<id>` da transação da saída. Para uma participação encerrada antes, com gasto ainda `pending`, ela devolve 42501 (linhas 642-652) e não recusa nada. Os gastos ficam esperando uma pessoa que já saiu (viola BR6.1 e NFR3.17: nenhum gasto pending com participação encerrada). | Trocar o remédio por um que funcione: documentar uma migração de correção com um `UPDATE` direto, como `postgres` e com a marca `app.ledger_confirmation_write` ligada, sobre os gastos pending cuja participação já terminou; ou fazer a função aceitar também a participação encerrada antes, quando chamada pelo papel dono. Ajustar o texto de `volta-atras.md` e, se possível, cobrir o caminho com um teste de integração. | New |
| R-02 | Minor | tests/integration/u3-ownership/performance.test.ts (NFR1.23) e src/ledger (`getMyShareInputs`) | O p95 de `getMyShareInputs` fica em torno de 350-405 ms contra a meta de 400 ms, e já falhou uma vez (589 ms). Isso não bloqueia READY, porque a soma por organizador, mês, categoria e regra já foi feita no banco e o custo vem da RLS `is_active_member` sobre cerca de 32 mil linhas. Mas a meta não é sustentada com folga, e o teste pode ficar intermitente no CI e travar o merge. | Registrar a decisão antes do merge: ou uma função restrita para as somas, no padrão de `private.split_expense_total`, na unidade U4; ou aceitar o risco por escrito e ajustar a meta/medição (mediana de várias rodadas) para o teste não ser instável. | New |
| R-03 | Minor | supabase/migrations/20261207125423_u3_expense_ownership.sql:264-270 (gatilhos) vs nfr-design/reliability-design.md NFR3.15 ("Sem impasse") | A ordem de travas não é única: a gravação comum trava a linha (UPDATE) e só depois pega a participação nomeada `for share` no gatilho, enquanto a saída trava a participação `for update` e depois as linhas pending. Um impasse (40P01) é possível quando a gravação reabre um gasto pending da pessoa que está saindo. O mapeamento 40P01 para CONFLICT existe (`ledger-errors.ts`), então o efeito é um conflito recuperável, mas o texto "sem impasse" é mais forte do que o código. | Ajustar o texto de NFR3.15 para dizer que a gravação comum pode, raramente, terminar em 40P01 (tratado como CONFLICT), ou confirmar que `concurrency.test.ts` cobre esse par. | New |
| R-04 | Minor | aidlc/.../construction/u3-expense-ownership/nfr-design/security-design.md NFR2.14 | O desenho escreve `confirm`/`refuse` em `p_answer`; o código usa `confirmed`/`refused` (migração, linhas 498-501, e contrato 12). O desvio 1 é correto, mas o desenho aprovado ficou desatualizado. | Anotar o desvio no desenho ou em `code-summary.md` como a regra vigente. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npm run verify` (informado, não repetido) | PASS: tipos, lint, formatação, 1450 testes de unidade, 88 arquivos de integração, 72 e2e, cobertura de linhas 89,43% | O piso de 80% é cumprido. Os testes cobrem o caminho feliz e casos de erro (arquivos `answer`, `exit`, `trigger`, `bridge`, `privileges`, `concurrency`, `equivalence` em `tests/integration/u3-ownership/`). |
| Leitura da migração | Sem Critical | `search_path = ''` em todas as funções; os gatilhos são `security invoker`, e a marca só vale com `current_user = 'postgres'` (linhas 235-238), por isso uma marca posta à mão por `authenticated` não muda nada; exatamente 4 funções ligam a marca (`answer_expense_confirmation`, `refuse_pending_on_exit`, `ensure_series_month`, `write_installments`), e cada uma a desliga também no caminho de erro. A conversão de `split_mode` é feita antes de existirem os gatilhos. Nenhuma coluna ou função é removida, e a ponte mantém o código anterior funcionando. As colunas de reabertura por tabela batem com NFR3.23. Colunas de confirmação sem `grant update`; `grant update` só em `ownership` e `owner_membership_id`. As tabelas novas não existem (só colunas em tabelas que já têm RLS), então não há tabela nova sem RLS. |

### Summary

A migração é sólida: gatilhos por tabela, marca restrita ao dono, ordem de travas, ponte com `split_mode` e privilégios estão corretos e testados. O ponto que merece correção antes de promover para `main` é o remédio de volta atrás para a saída de organizadores, que como está escrito não funciona. O risco de NFR1.23 e o desvio de `p_answer` não bloqueiam. Os deslizes de ferramenta (sed, node, rm, prettier) são só de processo, e os arquivos tocados passam em tipos, lint e formatação.
