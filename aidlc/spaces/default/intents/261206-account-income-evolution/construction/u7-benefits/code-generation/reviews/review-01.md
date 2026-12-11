## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-11
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | supabase/migrations/20261211023306_u7_benefits.sql > function app.check_paid_with_benefit (select from app.benefit) and app.archive_benefit | O gatilho lê `archived_at` do benefício sem travá-lo. `archive_benefit` trava só as séries que JÁ têm a marca. Se uma série sem marca recebe a marca do benefício ao mesmo tempo em que ele é arquivado, o gatilho vê o benefício ainda ativo, o arquivamento confirma, e a série fica marcada com um benefício arquivado. A partir daí `ensure_series_month` copia a marca para as ocorrências, o gatilho recusa com `benefit.notUsable` e a geração do mês do organizador inteiro falha para todos os membros. A janela é estreita, mas a consequência trava o organizador. `concurrency.test.ts` só cobre arquivar contra gerar, não arquivar contra marcar uma série. | No gatilho, ler o benefício com `for share` quando a marca é nova ou muda, para o arquivamento (`for update`) e a marcação se ordenarem. Como defesa extra, em `ensure_series_month` copiar a marca só se o benefício estiver ativo. Acrescentar um teste de concorrência de marcar a série contra arquivar. | New |
| R-02 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u7-benefits/functional-design/functional-spec.md > F4 item 1 ([Lançar gasto] em R14); code-summary.md > desvio 16 | O botão [Lançar gasto] de R14, que abre R9 com o benefício já escolhido, não foi construído (desvio 16). O plano não o pedia, mas o desenho funcional o define em F4. A tela da unidade fica sem um caminho que o desenho prevê, e a rastreabilidade não registra a lacuna. Os critérios AC6.2.x continuam atendidos pelo registro rápido (R9). | Construir o botão e ligá-lo ao `paidWithBenefitId` já aceito pelo `QuickAdd`, ou registrar a retirada de F4.1 no desenho funcional com a justificativa e a aprovação da pessoa. | New |
| R-03 | Minor | src/account/legal/privacy-policy/2026-12-v2.md (comentário de rascunho no topo) e src/account/legal/catalog.ts > versão 2026-12-v2 | A política v2 consta como em vigor desde 2026-12-10 e o proxy já cobra o aceite dela, mas o arquivo ainda é rascunho, com ressalvas sobre o provedor de email, a região e os prazos de retenção. Isso é bloqueado só pela lista de `docs/operacao/liberacao.md`, que é manual. Conferir também se o comentário HTML do topo não aparece para quem lê a política. | Garantir que o comentário não é exibido ao usuário. Manter a revisão da política como item bloqueante antes de `main`. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u7-benefits/code-generation/code-summary.md > Problemas em aberto (volta do código) | Voltar o código para antes de U7 prende no "Antes de começar" quem aceitou a v1 e a v2, porque `findLatest` devolve a v2. O contorno é um SQL manual em `volta-atras.md`. A migração em si é só de acréscimos e a volta do código funciona. | Aceitar com o contorno documentado, ou trocar a regra para "existe aceite das versões atuais" numa entrega seguinte, como o resumo já recomenda. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u7-benefits/code-generation/traceability.json > AC6.3.3, BR3.3, NFR1.69, NFR6.9 | Quatro linhas de rastreabilidade apontam para `e2e/u7-benefits`, que não rodou (servidor antigo na porta 3000). O `status` "OK" descreve a existência do teste, não uma execução. | Rodar `npx playwright test e2e/u7-benefits` com a porta livre, ou confiar no CI e manter o merge condicionado ao `ci` verde. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Leitura da migração (RLS, GRANTs por coluna, gatilhos, funções) | Sem falha estrutural | RLS ligada e forçada nas duas tabelas novas, com política por `auth.uid()`. GRANTs por coluna (insert de `kind, name`, update só de `name`; `archived_at` só pelas funções). Gatilho em SECURITY DEFINER com `search_path` vazio e nome `zz_` para rodar depois dos gatilhos de propriedade e de cartão. Só a autora muda a marca, exceto o `on delete set null` da exclusão de conta. Valores em `bigint` com check de faixa, sem ponto flutuante. |
| Resultados citados no code-summary (tsc, eslint, 2.180 testes de unidade, 429 de integração) | Não reexecutados por mim | Aceitos como relatados. A cobertura de integração inclui isolamento, mascaramento, exclusão de conta, concorrência e equivalência SQL e TypeScript. |
| e2e/u7-benefits, e2e de homologação e semente | Não executados | Conhecido e declarado. Rodam no CI e no `deliver.yml`. É uma lacuna de verificação, não bloqueia por si. |

### Summary

O desenho é sólido e confere com o que o desenho aprovado pede: RLS por pessoa, GRANTs por coluna, gatilho da marca, leituras restritas que incluem os organizadores deixados, exclusão de conta limitada à reação a `AccountDeleted`, mascaramento "other" para os demais membros, `/vr-va` no proxy e os dublês em memória que espelham as regras do gatilho. Há dois Major: a corrida entre marcar a série e arquivar o benefício, que pode travar a geração do mês, e o [Lançar gasto] de R14 que ficou fora. Os 25 desvios são aceitáveis: o 16 (botão) e o 25 (`sed -i` contra a regra de edição, sem efeito no resultado) precisam de registro ou ressalva, e os demais são ajustes razoáveis. Com dois Major e nenhum Critical, o veredito é READY, mas a corrida deveria ser corrigida antes do merge.
