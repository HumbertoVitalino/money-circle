## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-06T14:51:53Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u1-thin-slice/nfr-requirements/observability-requirements.md > NFR7.3 | NFR7.3 exige os códigos `income_source.create`, `income_source.change`, `income_source.end` e `income_source.delete`. O registrador atual (`src/platform/log/logger.ts`, regex `ROUTE`) só aceita os prefixos `category`, `organizer`, `invitation`, `membership`, `transaction`, `series`, `installment`, `card`, `month`, `overview`, `split`, `income`, `auth`, `policy` e `account`. `income_source` não está na lista, então esses quatro códigos viram `route: "unknown"` e a métrica por ação some. Só `split.consent` passa. O critério "a lista de códigos tem exatamente esses" não pega isso, porque olha a lista e não o que o registrador grava. | Acrescentar ao NFR7.3 a mudança da regex `ROUTE` (ou trocar os nomes por um prefixo já aceito). Fazer o critério de passa ou falha exigir que o registrador grave cada código novo como está, e não como `unknown`. Atualizar também `src/platform/log/logger.test.ts` e `docs/operacao/observabilidade.md`, que ainda citam `income.save`. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u1-thin-slice/nfr-requirements/security-requirements.md > NFR2.3 | NFR2.3 diz que o congelamento "separa os três casos do BR2.7" e lista três recusas 42501. O BR2.7 caso (3) tem quatro recusas: vínculo encerrado em outra transação que ainda tem consentimento, vínculo encerrado nesta transação sem marca, vínculo ativo com motivo de saída e `consent-withdrawn` de vínculo de outra pessoa. Falta também o 22023 para motivo inválido. NFR2.3 cita "vínculo ativo de outra pessoa" sem o motivo, e deixa de fora "vínculo ativo com motivo de saída" e o motivo inválido. Essas são as portas de falsificação mais diretas: um membro chamar o congelamento com motivo `left` num vínculo ativo, ou com motivo qualquer na renda de outro. | Reescrever NFR2.3 com as quatro recusas 42501 do BR2.7 e o 22023, cada uma com o seu teste de integração. Manter também o caso válido e as duas repetições. | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u1-thin-slice/nfr-requirements/scalability-requirements.md > NFR1.7 | O critério de passa ou falha de NFR1.7 é "teste que conta as instruções" e o requisito diz "poucas instruções", sem número. Não há limite que o teste possa afirmar ou violar. Isso contraria a exigência de critério mensurável e deixa o desenvolvedor adivinhar o teto. | Fixar um teto de instruções SQL do congelamento, independente do número de meses e de membros (por exemplo, no máximo N instruções com 10 membros e 36 meses, e o mesmo N com 3 membros e 3 meses). Fazer o teste afirmar esse teto. | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u1-thin-slice/nfr-requirements/observability-requirements.md > NFR7.4 e security-requirements.md > NFR7.2 | A confirmação de Q2 diz "Nenhum registro leva valor, nome ou identificador de pessoa". NFR7.4 só proíbe "nome de pessoa" e NFR7.2 diz que os eventos "levam só identificadores". O que o time confirmou é mais restritivo, e `docs/operacao/observabilidade.md` já afirma que os códigos da U6 não levam identificador de pessoa, participação ou organizador. | Alinhar NFR7.2 e NFR7.4 ao que foi confirmado em Q2: registros e métricas sem identificador de pessoa. Dizer que a regra "só identificadores" vale para os eventos de domínio e não para o registro. | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u1-thin-slice/nfr-requirements/security-requirements.md > NFR7.1 | O BR2.2 e o BR2.3 devolvem a lista de quem falta e o quê (por exemplo "falta a renda"). Isso revela a todos os membros que a renda de alguém é zero, inclusive de quem escolheu "só a proporção" e de quem ainda não consentiu. NFR7.1 e o modelo de ameaça só tratam o valor e os nomes das fontes, e não dizem se esse sinal é aceito. NFR2.2 diz que a renda só é lida de quem consentiu, mas o BR2.2 lê a renda para decidir "pronto". | Registrar se "falta a renda" de um membro sem consentimento ou com visibilidade "só a proporção" é um vazamento aceito. Se for, dizer isso como suposição. Se não, exigir que a função devolva só "falta preparação" e testar. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u1-thin-slice/nfr-requirements/performance-requirements.md > NFR1.1 a NFR1.3 | As metas dizem "95% das vezes" e "medido em teste de integração", sem o número de repetições nem o ambiente. Com poucas repetições o percentil 95 não significa nada, e o teste fica instável ou sempre passa. | Dizer o número mínimo de repetições (por exemplo, 100 por medida) e o ambiente (Supabase local do CI) em que o percentil é calculado. | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u1-thin-slice/nfr-requirements/reliability-requirements.md > NFR10.2 e NFR10.3 | `scripts/backup.sh` está documentado para produção ("Weekly backup of produção") e depende de `BACKUP_DB_URL`. NFR10.2 não diz que ela deve apontar para o projeto de homologação, nem confere que o arquivo se abre. NFR10.3 promete que os dados apagados voltam pelo backup, sem exigir ensaio da restauração. | Em NFR10.2, dizer que `BACKUP_DB_URL` aponta para a homologação e que o arquivo é descriptografado e listado antes do merge. Em NFR10.3, citar `docs/operacao/backup.md` como roteiro de restauração. | Resolved (reviewer) |
| R-08 | Minor | aidlc/spaces/default/intents/261206-account-income-evolution/construction/u1-thin-slice/nfr-requirements/observability-requirements.md > NFR7.3 | O `ROUTE` aceita `[a-z_]{1,40}` depois do ponto, então `income_source.create` e os outros códigos passam, desde que o prefixo entre na regex. Mas o comentário acima do `ROUTE` também lista os códigos. | Atualizar esse comentário junto com a regex. Isso não bloqueia. | New |

> R-01 Reviewer note: NFR7.3 agora exige acrescentar `income_source` ao `ROUTE` de `src/platform/log/logger.ts` (a regex atual não o tem e mandaria os códigos para `unknown`). O critério testa a linha gravada e manda atualizar `logger.test.ts` e `docs/operacao/observabilidade.md`.

> R-02 Reviewer note: NFR2.3 lista as quatro recusas 42501 (a a d) e o 22023, com um teste para cada, mais um teste por motivo válido e por repetição. Confere com o BR2.7 caso (3).

> R-03 Reviewer note: NFR1.7 fixa no máximo 10 instruções, com o mesmo número para 3 e 36 meses e para 2 e 10 membros, medido com `pg_stat_statements`.

> R-04 Reviewer note: NFR7.2 e NFR7.4 dizem o mesmo: os registros e as métricas não levam identificadores, e só os eventos levam identificadores.

> R-05 Reviewer note: NFR7.6 registra como aceito pelas histórias (AC1.2.2, AC1.2.3) que o estado "esperando" mostre quem não tem fonte ou consentimento. NFR2.2 limita a leitura a "tem fonte vigente", sem valor.

> R-06 Reviewer note: O desempenho passa a ser medido com 10 execuções de aquecimento e 100 medidas, no Supabase local do `npm run verify`, e o p95 é definido.

> R-07 Reviewer note: NFR10.2 aponta `BACKUP_DB_URL` para a homologação, em modo de sessão, e confere o arquivo antes do merge. Isso bate com `scripts/backup.sh`. NFR10.3 cita `docs/operacao/backup.md` e `tests/integration/u7/restore.test.ts`.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| traceability (nfr-requirements, u1-thin-slice) | passed (fire_id 50a350b5) | A rastreabilidade de `traceability.json` está íntegra. |

### Summary

Os sete achados anteriores estão corrigidos e conferem com o código e a documentação atuais. Não há defeito novo que bloqueie. A decisão de segurança que fica mais exposta é o "esperando" mostrar que alguém não tem fonte (NFR7.6), mas ela está registrada como aceita pelas histórias.
