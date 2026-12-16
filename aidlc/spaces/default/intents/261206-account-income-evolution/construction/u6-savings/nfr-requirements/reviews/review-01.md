## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10T03:55:43Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u6-savings/nfr-requirements/security-requirements.md > NFR2.39 | O requisito diz que as regras ficam no banco e lista os CHECKs de arquivada com valor zero e de teto do valor, mais o índice único em `(person_id, lower(name))`. Não lista um CHECK do nome (1 a 40 caracteres, sem espaços nas pontas), que é a BR1.1. A dona pode gravar direto pela API (INSERT e UPDATE pela RLS), então um nome só com espaços ou com milhares de caracteres passa, e o índice único em `lower(name)` não corta os espaços das pontas. | Acrescentar a NFR2.39 um CHECK do nome (tamanho de 1 a 40 e igual ao próprio `btrim`) e um teste de integração com INSERT direto de nome vazio, longo e com espaços nas pontas. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u6-savings/nfr-requirements/security-requirements.md > NFR2.39 e tabela de ameaças | Não há limite de caixinhas por pessoa. INSERT direto pela RLS permite criar linhas sem fim, e o patrimônio total soma o valor de todas elas no servidor com inteiros do JavaScript. O teto por caixinha é 9.999.999.999 centavos, então a soma só deixa de ser segura com mais de 900 mil caixinhas. O risco é pequeno, mas o requisito de abuso e de estouro (`balance.overflow`) não é tratado. | Decidir um teto de caixinhas não arquivadas por pessoa, imposto no banco, ou registrar de propósito que não há teto e por que a soma é segura. Pedir o teste correspondente. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u6-savings/nfr-requirements/security-requirements.md > NFR2.39 (concessões de `authenticated` em `app.savings_box`) | NFR2.40 diz quais concessões `authenticated` não tem em `savings_movement`, mas NFR2.39 não diz quais colunas `authenticated` pode inserir e atualizar em `savings_box`. Hoje o UPDATE vale para qualquer coluna, incluindo `id`, que não é protegido pelo gatilho (só `person_id` e `created_at`). | Dizer que `id` também não muda, ou listar as colunas permitidas por concessão de coluna, e cobrir com teste de integração. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| sensor-traceability (nfr-requirements, u6-savings) | Não concluiu: "cannot resolve the active intent record directory" (gaps, orphans e alvos inválidos vazios) | A execução a partir do shell do revisor não achou a intenção ativa. Nada a concluir da ferramenta; conferi a rastreabilidade à mão: as origens de NFR2.39 a NFR2.43 existem em `rules.md` (BR1.1, BR1.4 a BR1.10, BR3.1 a BR3.3) e a decisão da revisão 1 do desenho (caminho de gravação, ressalva da exclusão) está resolvida. |
| Conferência dos fatos no código | `private.invalidate_balance` já volta sem fazer nada com `app.account_deleting` ligado (`20261207234217_u4_balance_summary.sql`, linha 112, e `20261208092800_u4_balance_dirty_log.sql`, linha 77); as funções de exclusão atuais seguem a mesma forma do NFR2.42 | A ressalva da exclusão da revisão 1 do desenho (R-02) e o caminho de gravação por funções restritas (R-01) estão resolvidos e batem com o código. A numeração NFR2.39 em diante continua a de U5 (até NFR2.38), sem colisão. |

### Summary

Os requisitos de segurança de U6 fecham as ameaças reais: isolamento por RLS forçada, escrita de movimento só por funções SECURITY DEFINER com trava e invalidação na mesma transação, exclusão de conta com guarda e sem tocar no saldo de ninguém, e registros sem valores, tudo coerente com o que o banco já faz em U4 e U5. Os três achados são Minor (CHECK do nome, teto de caixinhas por pessoa, concessões por coluna) e não bloqueiam.
