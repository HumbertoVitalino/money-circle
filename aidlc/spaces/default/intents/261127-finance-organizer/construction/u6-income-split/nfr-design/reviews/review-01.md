## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-03T14:16:38Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u6-income-split/nfr-design/security-design.md > Caminhos restritos, linha `app.split_expense_total` | A função só aceita quem chama sendo membro ativo "ou ser chamada de dentro de `app.freeze_split_on_exit`". O Postgres não tem como uma função saber que foi chamada por outra função (as duas são `SECURITY DEFINER` do mesmo dono, e `auth.uid()` e `current_user` são iguais). Um sinal por variável de sessão (`set_config`) qualquer usuário autenticado consegue forjar. Como a pessoa que sai deixa de ser membro ativa (U3 zera `person_id` e põe `status = 'ended'` na mesma transação), o congelamento não passaria na primeira condição e a saída falharia. Como está escrito, não dá para implementar sem adivinhar. | Separar o cálculo da soma em uma função interna num esquema não exposto a `authenticated` (sem `EXECUTE` para o papel), chamada pelo congelamento e pela `app.month_split`. Deixar `app.split_expense_total` só com a conferência de membro ativo. Registrar o teste de que `authenticated` não executa a função interna. | New |
| R-02 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u6-income-split/nfr-design/traceability.json > upstream_ids e coverage | Faltam NFR8.6, NFR11.9, NFR13.13 e NFR13.14, que estão nos requisitos da U6 e são tratados no texto (`observability-design.md`, `logical-components.md`). A cobertura declarada é de 20 itens, e os requisitos têm 24. | Incluir os quatro itens em `upstream_ids` e em `coverage`, apontando para `observability-design.md` e `logical-components.md`. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u6-income-split/nfr-design/security-design.md > Congelamento e repetição | O teste "encerrada na transação corrente" é sólido: U3 grava `ended_at = now()` em `app.end_membership` e publica `MembershipEnded` na mesma transação, e `now()` é o início dela. Mas a participação encerrada já não tem pessoa (`person_id` nulo), e o desenho não diz quem pode chamar. A repetição (caso 2) devolve "sem erro" a qualquer autenticado para qualquer id de participação. Assim, erro e silêncio dizem se uma participação alheia ainda tem renda. Na prática o risco é baixo, porque o id é um uuid. | Exigir que a chamada venha só da reação (por exemplo, sem `EXECUTE` direto para `authenticated`, chamada por função interna) ou fixar o resultado igual nos casos 2 e 3 para quem não é do organizador. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u6-income-split/nfr-design/reliability-design.md > NFR9.28 | O `for update` só trava linhas que já existem. Uma renda nova (inserção) não é bloqueada. Isso é inofensivo para o fechamento do mês, porque um mês fechado exige que todos já tenham linha. Mas, em `READ COMMITTED`, uma alteração que esperou o `for update` reavalia a política com o instantâneo antigo e não enxerga o congelado recém-gravado, e então pode mudar renda de mês congelado. | Aplicar "nunca num mês congelado" num gatilho `BEFORE UPDATE` (que lê com instantâneo novo), não só na política, e incluir um teste paralelo disso. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261127-finance-organizer/construction/u6-income-split/nfr-design/security-design.md > Exclusão da conta e as cotas guardadas | O desenho só aceita a dedução com 2 pessoas. Mas proporção e cota em centavos, com o total do mês visível, permitem calcular a renda de qualquer outro membro a partir da própria renda, com qualquer número de membros, quando o total é grande. O teste de segurança 1 só varre o valor literal da renda. | Registrar que o limite de privacidade é "o valor literal não sai", não "a renda não é dedutível", e alinhar o texto da tela. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Conferência manual de `traceability.json` | 20 ids cobertos, 4 faltando (NFR8.6, NFR11.9, NFR13.13, NFR13.14) | Gera o segundo achado Major |
| Código da U3 (`supabase/migrations/20261129205800_u3_organizers_security.sql` linha 305, `src/organizers/application/members.ts` e `on-account-deleted.ts`) | `ended_at = now()` e `scope.publish("MembershipEnded")` na mesma transação | A premissa da chamada válida se sustenta |
| `src/platform/log/logger.ts` linha 28 | O padrão aceita hoje os prefixos citados e não `split`/`income`; os códigos propostos casam com `[a-z_]{1,40}` | A afirmação do desenho é verdadeira, e o acréscimo dos dois prefixos está previsto |

### Summary

A base é consistente (mesmas regras de acesso da U1/U4, congelamento atômico com a saída e reações repetíveis), mas a trava de `app.split_expense_total` "chamada de dentro de" outra função não existe no Postgres e precisa virar uma função interna sem `EXECUTE` para `authenticated`. Com dois achados Major (ela e a rastreabilidade incompleta), o desenho passa por regra, e ambos devem ser corrigidos antes da geração de código.
