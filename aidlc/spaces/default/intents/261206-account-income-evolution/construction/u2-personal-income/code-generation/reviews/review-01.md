## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/code-generation/code-summary.md > Desvios, item 1 (supabase/migrations/20261207042226_u2_income_adjustments.sql) | A migração de U2 foi editada depois de aplicada só no Supabase local. O git confirma que ela nunca foi commitada: o arquivo e o snapshot estão como `??` e só o `_journal.json` está modificado. A regra "migração aplicada não se edita" vale para homologação e produção, então editar o arquivo é aceitável. Ainda assim, o banco local pode ter ficado com o corpo antigo de `app.person_month_incomes` se alguém não o recriou do zero. | Aceitar a leitura do desvio 1. Antes do commit, recriar o banco local do zero (`supabase db reset`) e rodar o teste de planos (`tests/integration/u2-income/plans.test.ts`) para confirmar que o arquivo final é o que passa. Depois do primeiro `supabase db push` em homologação, qualquer correção vira migração nova. | New |
| R-02 | Minor | src/testing/in-memory.ts > `monthTargets` (cerca da linha 1785) | O dublê ordena por `localeCompare` e o SQL por `order by o.name, o.id` na collation do banco. Os dois podem divergir em nomes com acento ou caixa diferente. O dublê também não aplica o filtro de mês de criação do organizador, e isso já está comentado no código. | Registrar a diferença de ordenação como limitação conhecida, ou ordenar o dublê do mesmo modo que a collation do banco. Nenhum teste atual depende disso. | New |
| R-03 | Minor | src/ui-kit/MonthIncomeDialog/MonthIncomeDialog.tsx > linha 203 (`splitNotices(..., sources.length > 0 && splitIncome === 0)`) | O aviso de 0% depende só da renda das fontes ser zero e de existir ao menos uma Divisão afetada. Isso bate com o texto de BR5.3. Fica sem cobertura o caso de uma renda de 0 de uma fonte ainda não ajustada junto com outras fontes. | Opcional: acrescentar um teste de `splitNotices` para a soma zero com várias fontes. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Verificação já rodada pelo autor (tipos, lint, formatação, unidade 1.235, integração 641, e2e 64 de 65, cobertura 88,92%) | Não rerodei; o resumo registra o teste instável de U3 passando 3 de 3 | Aceito como evidência; sem rerodar a suíte completa, como pedido |
| Existência dos arquivos citados em `traceability.json` | 23 caminhos conferidos, nenhum faltando | As linhas OK apontam para arquivos reais; AC7.1.3 vai para u4 e AC7.2.2 para u5, e ambos estão corretos para U2 |

### Summary

A leitura não achou defeito Blocker nem Major. A migração segue o D-01:
- as funções são substituídas com `create or replace`, com as mesmas assinaturas e sem `drop`, e os grants são reafirmados;
- as duas tabelas novas têm RLS ligada e forçada, uma política por operação concedida, grants por coluna e `bigint` em centavos;
- a prontidão de `month_split` tem a ordem certa: `no-income`, depois `no-consent`, depois soma zero aguardando; as cotas só saem com soma maior que zero, e o resto não chega a quem tem renda zero;
- o congelamento usa a mesma prontidão e não congela mês de soma zero;
- `my_month_split_targets` é `security definer`, com `search_path` vazio, recusa sem chamador com 42501 e não devolve renda;
- a exclusão de conta apaga avulsas, ajustes, valores e fontes na ordem, dentro de uma transação.

O domínio, o dublê em memória e o SQL concordam em `monthReadiness`. Os casos de uso:
- `saveMonthIncome` valida antes da trava, trava uma vez, planeja tudo e só então escreve;
- BR1.2 e BR1.9 estão aplicados;
- `setEnd` apaga os ajustes depois do novo fim;
- `addOneOff` é idempotente por `(person_id, idempotency_key)`;
- fonte ou avulsa de outra pessoa dá NOT_FOUND;
- não há ponto flutuante nem valores no log.

Os handlers passam por `handle()`/`guarded`, com limites de zod, e `entriesMonthOf` rejeita mês futuro, anterior a 2000-01 e array. Os desvios 2 a 8 são razoáveis. Os três pontos acima são Minor e não bloqueiam.
