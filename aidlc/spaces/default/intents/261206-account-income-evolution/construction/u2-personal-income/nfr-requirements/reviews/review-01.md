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
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/nfr-requirements/reliability-requirements.md > NFR10.4 (e tech-stack-decisions.md > "Prontidão com renda zero") | NFR10.4 diz que a migração só "troca os corpos" de `app.person_month_incomes`. Mas a decisão de stack acrescenta a coluna `has_source` ao retorno da função. Em U1 ela é `returns table (person_id, month, income_cents)` (migração 20261206151733, seção 7). `create or replace function` do PostgreSQL recusa mudar o tipo de retorno (erro 42P13), então a migração como descrita falha. Soltar a função (`drop function`) e recriá-la apaga os `revoke` da NFR2.10. A afirmação "só acrescenta, sem mudar assinaturas" é portanto imprecisa para essa função. A leitura de código confirma que só funções SQL a chamam, então o código de U1 não quebra. | Reescrever NFR10.4 para dizer que `person_month_incomes` é solta e recriada com a coluna nova, na mesma migração, junto com `month_split` e `freeze_split_on_exit`. Exigir que os `revoke` sejam reaplicados e que o teste de catálogo da NFR2.10 rode depois da migração. Ou então fixar a alternativa de uma função nova ao lado da antiga, que preserva a função da publicação anterior. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/nfr-requirements/performance-requirements.md > NFR1.10 a NFR1.12 | As metas de 300 ms e de 400 ms são medidas no Supabase local com 100 medidas. O volume de referência traz 6.000 avulsas e 20 fontes, mas o texto não diz qual teto de linhas lidas `getMonthlyIncomeTotals` de 12 meses admite. Também não diz que o plano de NFR1.15 cobre a leitura das avulsas por intervalo. A meta é mensurável, mas depende só do plano. | Acrescentar o critério de que `getMonthlyIncomeTotals` lê as avulsas por varredura de índice limitada ao intervalo de 12 meses, ou aceitar a meta como está. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u2-personal-income/nfr-requirements/security-requirements.md > NFR7.8 | A aceitação do 0% revela, só para quem já vê a proporção, que o membro está com proporção zero. Isso não distingue renda zero de "sem fonte" nem de ajuste zero. Já é dito que nenhum texto o explica, mas o requisito não pede que o 0% seja igual nos três casos. | Acrescentar ao critério de NFR7.8 que renda zero por ajuste e renda zero sem fonte dão resposta idêntica para os outros membros. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| aidlc engine sensor fire traceability (nfr-requirements, u2-personal-income) | passed | A cobertura NFR1 a NFR10 está completa, com NFR9 como N/A, remetido a u4-personal-balance. Honesta. |
| Verificação do código de U1 (`person_month_incomes`, `ROUTE` do registrador) | R-01 confirmado; `income_one_off` ausente do `ROUTE` como NFR7.9 afirma | A mudança do tipo de retorno exige `drop`. O ajuste de `ROUTE` já está previsto no artefato. |

### Summary
Os requisitos são mensuráveis, coerentes com U1 e com as regras do projeto, e o modelo de ameaça cobre `my_month_split_targets` e o 0%. Mas a afirmação de migração aditiva (NFR10.4) é inexata: a coluna `has_source` muda o tipo de retorno de `person_month_incomes`, o que `create or replace` não permite. Isso precisa ser corrigido antes de seguir.

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| - | - | - | No findings | No action required | Resolved |
