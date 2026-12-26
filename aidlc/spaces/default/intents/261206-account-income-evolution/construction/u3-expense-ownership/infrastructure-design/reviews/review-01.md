## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u3-expense-ownership/infrastructure-design/cicd-pipeline.md > Caminho de U3, passo 5 | O texto diz que o passo de R$ 50,00 de `e2e/homologacao/entrega.spec.ts` "já passa pelo gatilho novo, num gasto do organizador da conta de teste fixa" e que isso confere a gravação comum depois da migração. O spec só entra, preenche valor e categoria e clica em registrar; não escolhe organizador nem "de quem é". Numa conta solo o gasto cai no organizador Pessoal, e o NFR de confiabilidade diz que ali `ownership` e `split_mode` ficam nulos. O gatilho roda, mas só toma o ramo curto. O caminho do organizador compartilhado (`app.ledger_write_context`, `for share` na participação, a decisão de confirmação) não é exercido. O passo 5 e o alerta "Conferência de homologação vermelha" em `monitoring-design.md` superestimam a cobertura. | Reescrever o passo 5 dizendo que a conferência automática cobre só a gravação no Pessoal (o gatilho roda e a ponte deixa as colunas nulas). Registrar que o caminho compartilhado depende da conferência manual do passo 6 e dos testes de integração. Se quiser cobertura automática, acrescentar ao spec, sem segundo membro, um gasto "Só minha" ou "Dividido" num organizador compartilhado da conta fixa. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u3-expense-ownership/infrastructure-design/cicd-pipeline.md > Caminho de U3, passos 3 e 7 | "Sem backup antes do merge" vale para o segundo PR em `develop`. O `team.md` (Deployment) exige o backup de produção do dia em todo PR de `develop` para `main` que traga migração, e a promoção final da fatia 4 vai trazer a migração de U3. O texto dá a entender que nenhum backup se aplica a U3. | Acrescentar que a decisão vale só para `develop`. Na promoção para `main`, o backup segue a regra do `team.md` e o modelo de pull request. Se a produção ainda estiver sem dados reais, dizer isso com a verificação a fazer (ver a seção de volta atrás de `docs/operacao/backup.md`). | New |
| R-03 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u3-expense-ownership/infrastructure-design/cicd-pipeline.md > Volta atrás | A volta atrás por Instant Rollback depende da ponte de `split_mode`. Está coerente com o NFR (ponte no INSERT e no UPDATE, `split_mode` mantida, recriação das funções com as mesmas assinaturas). Falta dizer o efeito do código anterior sobre pendências: ao editar pelo código antigo um gasto "Só de [nome]", a ponte limpa `owner_membership_id` e a confirmação, e a pessoa nomeada perde a pendência sem aviso. O texto só diz que o gasto aparece como Individual. | Acrescentar uma frase com esse efeito e o critério de uso do rollback (por exemplo, evitar editar gastos "Só de" até a correção). | New |
| R-04 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u3-expense-ownership/infrastructure-design/cicd-pipeline.md > Caminho de U3, passo 4 | A frase "traz U2, U3 e U4 juntas" afirma uma unidade que ainda não foi construída. Se a fatia mudar de ordem, o pipeline fica incorreto. | Trocar por "traz as unidades já construídas da fatia 1" ou citar a fonte do plano. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Sensor de rastreabilidade (`traceability.json`) | Passou, segundo o brief. Li o arquivo: 36 IDs de NFR, todos `OK`, com destino em seções que existem | Cobertura honesta em geral. NFR1.19 e NFR1.23 apontam para os passos de CI, não para um alerta, o que é coerente com o SLO medido por teste. A cobertura do passo 5 é a única superestimada (ver o primeiro achado) |
| Comparação com `ci.yml` e `deliver.yml` | O CI roda em `pull_request` para `develop` e `main`. O `deliver.yml` tem `migrar`, `publicar` e `conferir`. Os nomes dos passos citados existem ("Apply pending migrations", "Demo end to end with the test account") | Os fluxos descritos são os reais |
| Consistência com o desenho não funcional | Seis passos da migração, nomes das funções, trava `for share`, ponte (NFR3.20) e códigos (NFR7.13 e NFR7.14) conferem com `reliability-design.md` | Sem divergência de nomes, ordem ou SLO |

### Summary

O desenho é coerente com o desenho não funcional e com o pipeline real, e a história de volta atrás pela ponte de `split_mode` se sustenta. A decisão de não fazer backup é aceitável para o PR em `develop`. A alegação mais fraca é a de que o passo de R$ 50,00 exercita o gatilho no organizador compartilhado: ele só passa pelo ramo do Pessoal. Isso é corrigível por texto e não bloqueia, por isso READY (um Major e três Minor).
