## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07
**Iteration:** 1
**Verdict Dictated:** no

### Prior findings
None. (This is iteration 1.)

### New findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/nfr-design/reliability-design.md > Desvio D-01 (e security-design.md > NFR2.10 e NFR7.8) | O desvio D-01 troca a prontidão de `income_cents > 0` para "existe linha" (`i.person_id is not null`) e afirma que, com todos prontos e soma zero, a Divisão espera com `no-income`. Mas o SQL real não faz isso sozinho. Em `month_split`, `ready` hoje implica `income > 0`, e isso garantia `income_sum > 0` quando `missing = 0`. Com `ready` por existência de linha, todos os membros podem estar prontos com soma zero: `missing = 0`, `share_floor`/`bp_floor` = 0 e `share_left = v_total`. A resposta sairia com status `complete`, 1 centavo para os primeiros `rank <= v_total` e nenhum `no-income`. Em `freeze_split_on_exit` o `having bool_and(...)` também passaria e o congelamento gravaria um mês de soma zero com proporções zero (`bp_left` = 10000 sobre `rank`). A regra BR3.6 ("soma zero: esperando; não congela") não tem mecanismo no desenho. Além disso, `missingReason` hoje usa `f.income = 0 -> 'no-income'`: um membro com fonte ajustada para zero e sem consentimento passaria a mostrar `no-income` em vez de `no-consent`, contra NFR7.8 ("`no-income` só sem linha"). | Especificar as mudanças de SQL nas duas funções. (1) Em `month_split`, carregar `has_source` (linha existe) e definir `ready = has_source and consentiu`. Quando todos estão prontos e `income_sum = 0`, contar `missing` como todos os membros e usar `no-income` para cada um. O motivo passa a ser `not has_source -> no-income`, `not consentiu -> no-consent` e soma zero -> `no-income`. (2) Em `freeze_split_on_exit`, `lines` carrega `has_source` e o `having` exige `bool_and(has_source and consentiu) and sum(income) > 0`. (3) Acrescentar ao teste de equivalência de NFR8.6 e ao dublê os casos: todos com ajuste zero, e membro zerado sem consentimento. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/nfr-design/reliability-design.md > D-01, argumento "linha existe se, e só se, há fonte vigente" | O argumento vale hoje, mas depende de um invariante que o banco não garante. Em `app.person_month_incomes`, o `lateral ... limit 1` sem valor em vigor remove a fonte do resultado, ou seja, uma fonte vigente sem linha em `income_source_amount` com `from_month <= mês` não gera linha. `create` do repositório sempre grava o valor em `start_month`, então pelo caminho da aplicação o invariante vale. Porém `income_source_amount` tem `grant delete` para `authenticated` e não há restrição que exija esse primeiro valor. Uma fonte sem valor inicial vira "sem fonte" silenciosamente. | Registrar em D-01 o invariante (todo `income_source` tem um valor com `from_month <= start_month`) e acrescentar um teste que o confira. Opcional: usar `left join lateral` com `coalesce(ajuste, padrão)` para que a existência da linha dependa só da fonte. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/nfr-design/scalability-design.md > NFR1.17 vs security-design.md > NFR2.9 | Os dois documentos se contradizem sobre `app.my_month_split_targets`. A escala diz "função `language sql` com uma instrução". A segurança diz `language plpgsql`, com `if auth.uid() is null raise 42501` e `return query`. A contagem de instruções e o plano medidos por `pg_stat_statements` mudam entre as duas formas. | Escolher uma forma (plpgsql, que é o que a recusa 42501 exige) e corrigir NFR1.17 e o teste de contagem. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/nfr-design/security-design.md > NFR2.8 | O desenho dá `grant select, insert, update, delete` na tabela inteira. U1 usa privilégios por coluna (`grant insert (source_id, from_month, amount_cents)` e `grant update (amount_cents)`). Com o `grant` de tabela, uma consulta escrita à mão poderia alterar `source_id` e `month` de uma linha de ajuste, e `idempotency_key` e `received_on` nas avulsas, além das colunas pensadas. A política com `with check` limita à própria pessoa, mas é mais largo do que o modelo de U1. | Usar privilégios por coluna, como em U1, e acrescentar ao teste de privilégios. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| aidlc engine sensor fire traceability (nfr-design, u2-personal-income) | passed | Rastreabilidade estrutural ok. Os nomes de código conferem: `handle`, `guarded`, `isSameOrigin`, `withPersonTransaction`, `lockMine`, `setEnd`, `ROUTE` (o prefixo `income_one_off` ainda precisa ser incluído, o que o NFR7.9 já prevê), `organizer.kind`. D-01 foi lido no SQL real: a existência de linha vale pelo invariante de R-02. A ordem de travas com o congelamento é correta, porque o salvar toma uma só trava (a própria) e o congelamento toma as de todos em ordem de id, sem ciclo. O ponto aberto é a prontidão de R-01. |

### Summary
D-01 é viável quanto à assinatura e aos privilégios, mas trocar `income > 0` por existência de linha quebra a garantia implícita de soma maior que zero; o desenho não diz como `month_split` e o congelamento tratam a soma zero e o motivo `no-consent`, e um desenvolvedor seguindo-o produziria uma Divisão "completa" espúria (R-01).

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| - | - | - | No findings | No action required | Resolved |
