## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10T16:37:27Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u7-benefits/nfr-requirements/security-requirements.md > NFR2.44 (UPDATE só em `name` e `archived_at`) e NFR2.48 | O NFR2.44 dá à pessoa UPDATE direto em `archived_at` de `app.benefit`. Assim ela pode arquivar sem passar por `app.archive_benefit` (NFR2.48), que é quem tira a marca das séries. Também pode desarquivar, o que reabre o benefício fora da função. Em ambos os casos fica uma série marcada com benefício arquivado. A regra BR1.6 diz que isso nunca acontece, e a geração mensal depende dela. O gatilho de NFR2.46 recusa com 23514 o lançamento gerado para essa série, e a segurança do arquivamento só vale pelo caminho da função. | Tirar o privilégio de UPDATE em `archived_at` e deixar o arquivamento só por `app.archive_benefit`. Se o desarquivamento existir no produto, dar-lhe função própria. Se não existir, vedar por gatilho. Acrescentar a verificação: UPDATE direto de `archived_at` falha, e o teste de integração cobre esse caso. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u7-benefits/nfr-requirements/security-requirements.md > NFR2.50 (Decisão: coluna legível pelos membros) | O mascaramento de `paidWithBenefit` existe só no repositório do Ledger. A RLS do gasto deixa qualquer membro com o JWT ler `paid_with_benefit_id` direto pelo PostgREST. Dá para saber que o gasto de outra pessoa foi pago com benefício e obter o id do benefício dela. O texto afirma que "só o repositório lê", mas isso é garantido por regra de lint, não pelo banco. O risco aceito fica mais fraco do que a redação sugere. | Reescrever a decisão para dizer que o vazamento é possível pelo PostgREST e que se aceita revelar a marca e o id aleatório. Ou então esconder a coluna por privilégio de coluna ou por visão. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u7-benefits/nfr-requirements/security-requirements.md > NFR2.44, NFR2.45, NFR2.46 | Os requisitos não dizem os privilégios de coluna das tabelas existentes. `app.transaction` e `app.recurring_series` precisam de GRANT de INSERT e UPDATE em `paid_with_benefit_id`. O U5 só concedeu UPDATE de `card_id` em coluna isolada (`20261209091739_u5_shared_cards.sql:233`). O U6 testou as tabelas novas no catálogo de RLS (commit `7037aa8`). Nada pede o mesmo aqui. | Acrescentar o GRANT em coluna de `paid_with_benefit_id`, o REVOKE de EXECUTE do gatilho e a atualização do teste do catálogo de RLS e de funções com `app.benefit` e `app.benefit_recharge`. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u7-benefits/nfr-requirements/security-requirements.md > NFR2.52 | O texto diz que o `proxy` confere "toda rota do app". Na verdade `src/proxy.ts` confere só os prefixos de `PROTECTED_PREFIXES`. Hoje as telas de U7 ficam em rotas já cobertas. Uma rota nova fora da lista passaria sem aceite. O teste citado cobre só a versão `2026-12-v2` e não a lista de prefixos. | Corrigir a redação para "rotas em `PROTECTED_PREFIXES`". Exigir que qualquer rota nova de U7 entre na lista e que o teste do `proxy` cubra isso. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensor-traceability | pass: true, sem lacunas, órfãos nem alvos inválidos | A rastreabilidade está coerente. |

### Summary

Os requisitos seguem bem o padrão de U4 a U6: RLS forçada, funções SECURITY DEFINER com `search_path` vazio, exclusão de conta restrita e registros sem dados. A lacuna principal é o UPDATE direto em `archived_at`, que contorna `app.archive_benefit` e quebra uma invariante de que a geração mensal depende. É um item Major só, então o veredito é READY, com a correção recomendada antes do desenho de NFR.
