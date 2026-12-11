## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u7-benefits/nfr-design/security-design.md > NFR2.46, gatilho `app.check_paid_with_benefit()` (`BEFORE INSERT OR UPDATE OF paid_with_benefit_id, ownership, card_id`) | A condição 4 (só `ownership = 'author'` ou organizador pessoal) pode ser contornada pela API direta. O `authenticated` ainda tem `grant update (split_mode)` em `app.transaction` e `app.recurring_series` (`20261203200900_u6_income_split_security.sql` linhas 191-192, nunca revogado). `UPDATE ... SET split_mode = 'split'` faz o gatilho `transaction_ownership_guard` (e o da série) trocar `new.ownership` para `'split'` na ponte (passo 1). Mas `UPDATE OF` olha só as colunas do SET do comando, e não as que outro gatilho altera. Então `check_paid_with_benefit` não dispara, e um gasto com marca de benefício vira compartilhado, com o VR/VA da pessoa entrando na divisão. No INSERT o gatilho sempre dispara, mas o nome do gatilho não está definido. Gatilhos BEFORE rodam em ordem alfabética. Se `check_paid_with_benefit` rodar antes de `transaction_ownership_guard`, ele vê `ownership` ainda nulo num INSERT que só traz `split_mode`, e recusa por engano um gasto válido. | Disparar o gatilho em todo UPDATE, ou incluir `split_mode` na lista de colunas, e conferir pelo estado final da linha. Fixar o nome do gatilho para que rode depois de `transaction_ownership_guard` e de `transaction_card_guard` (por exemplo, nome começando com `z_`), registrando a ordem no desenho. Acrescentar ao teste de integração do gatilho o caso `update set split_mode = 'split'` num gasto marcado, nas duas tabelas. | New |
| R-02 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u7-benefits/nfr-design/security-design.md > NFR2.46 e NFR2.53 (grant insert/update de `paid_with_benefit_id` + condições do gatilho) | Nenhuma condição exige que quem escreve a marca seja a dona do benefício. A política `transaction_update` (`20261203025700_u4_ledger_security.sql` linhas 41-44) deixa qualquer membro ativo do organizador atualizar a linha. O desenho concede `update (paid_with_benefit_id)` a `authenticated`, e o próprio functional-spec diz que a coluna fica legível pelos membros. Assim, o membro B pode, pela API direta, apagar a marca de um gasto da autora A (o que aumenta o saldo dela). Também pode trocar a marca por outro benefício de A, cujo identificador ele leu na coluna. O gatilho só confere que o benefício é da autora do gasto (condição 3), e não que `auth.uid()` é essa pessoa. Isso quebra o isolamento por pessoa que o desenho promete (camadas 3 e 6). | Quando `paid_with_benefit_id` muda e a escrita não vem do contexto restrito (FK `set null` ou função de arquivar), exigir que `auth.uid()` seja a pessoa de `author_membership_id`, recusando com 42501. Alternativa: tirar o `update (paid_with_benefit_id)` de `authenticated` em `app.transaction` e passar a troca por função restrita. Cobrir com teste de integração como outro membro, apagando e trocando a marca. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u7-benefits/nfr-design/security-design.md > NFR2.50 | O mascaramento por left join sob RLS funciona para a autora, porque `benefit_select` é por `person_id`, inclusive com o benefício arquivado. Mas ele só vale para a leitura pelo repositório. Como a coluna segue legível pela API direta, o identificador do benefício de A vira entrada para o ataque do achado anterior. | Registrar no desenho que o mascaramento é só de apresentação. Depois de corrigir o achado 2, anotar que o identificador exposto deixa de ser perigoso. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensor-traceability (nfr-design) | pass: true; gaps, orphans e invalid vazios | A rastreabilidade está completa. |
| ON DELETE SET NULL na exclusão da conta | verificado em `20261207125423_u3_expense_ownership.sql` e `20261209091739_u5_shared_cards.sql` | `transaction_ownership_guard`, `recurring_series_ownership_guard` e `transaction_card_guard` não recusam um UPDATE que só zera a coluna. Não é reaberto nem muda dono, e o ramo "Keep" preserva o resto. O gatilho novo não faz nada com valor nulo. O balance_invalidate já trata `app.account_deleting`. Sem achado. |
| `app.archive_benefit` atualiza `recurring_series` | verificado | O guarda da série retorna cedo, sem reabrir, e `ledger_write_context` não é chamado. Passa. |

### Summary

O desenho é implementável e a maior parte da defesa confere com o código: a exclusão de conta, o arquivamento e o mascaramento por RLS passam pelos guardas existentes. Há dois Majors no gatilho de conferência do Pago com: o contorno por `split_mode` com a ordem dos gatilhos indefinida, e a escrita da marca por outro membro. Ambos devem ser corrigidos antes do código; o veredito é READY apenas porque são dois, o limite da regra.
