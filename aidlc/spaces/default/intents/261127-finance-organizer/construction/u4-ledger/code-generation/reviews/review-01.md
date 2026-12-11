## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-03T07:52:55Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | src/ledger/application/edit-transaction.ts > editTransaction, scope "forward" (and supabase/migrations/20261203025700_u4_ledger_security.sql > grant update on recurring_series, `day_of_month`) | A regra BR15.4 manda encerrar a série no mês editado e abrir uma série nova. O código altera a mesma série e regrava todas as ocorrências do mês em diante. Os meses anteriores e AC2.10.1 ficam iguais, mas um cenário muda. Se a pessoa edita "este e os próximos" no mês M e depois faz o mesmo num mês anterior M0, a regra literal deixa intacta a edição de M, que está na série nova. O código sobrescreve M, porque a série é uma só. O desvio também abriu o privilégio de update em `day_of_month`, que o plano não previa, e a pessoa não aprovou o desvio. | Fazer a regra como está escrita, ou registrar a mudança de BR15.4 no artefato de design com aprovação explícita. Se o desvio ficar, cobrir com teste o cenário de duas edições encadeadas. | New |
| R-02 | Minor | src/ledger/application/edit-transaction.ts > editTransaction (series.update, updateOccurrencesFrom, transactions.update) | São três escritas separadas, sem transação única. Uma falha no meio deixa a série alterada com as ocorrências antigas, ou o contrário. | Juntar as escritas numa operação atômica, ou registrar que o `month.ensure` e a nova tentativa reparam o estado. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run --project unit src/ledger src/account src/shared-kernel src/platform/events src/platform/log` | 26 arquivos, 237 testes, todos passaram | OK |
| `npx vitest run --project unit src/ui-kit/QuickAdd src/ui-kit/TransactionRow "src/app/(app)/inicio" ...` | 7 arquivos, 66 testes, todos passaram | OK |
| `npx vitest run --project integration tests/integration/u4` | 10 arquivos, 81 testes, todos passaram (Supabase local reiniciado pelo comando) | OK |

Conferências sem achado:
- As cinco funções restritas são `SECURITY DEFINER` com `search_path` vazio, com `revoke` de public, anon e service_role e `grant` só a `authenticated` (NFR3.20). Cada uma confere membro ativo, dona ativa ou a marca `app.account_deleting` (NFR3.21, NFR3.22).
- As três tabelas novas (`recurring_series`, `installment_purchase`, `card`) têm RLS ligada e forçada.
- Os valores monetários usam inteiros em centavos. A divisão de parcelas é feita em inteiros, no banco e em `splitCents`.
- Não achei elemento de dados fora do plano, a não ser a abertura de `day_of_month` apontada acima.
- A nota do `.gitignore` e do `README.md` não se aplica: nenhum dos dois está em `source-manifest.json`.

### Summary

A unidade está implementável e verificada: testes de unidade e integração passam, e a RLS e as funções restritas seguem o desenho. O ponto a pesar no gate é o desvio de BR15.4, que muda o resultado de edições encadeadas de "este e os próximos".
