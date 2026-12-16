## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-04T11:50:47Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261127-finance-organizer/construction/u7-account/code-generation/traceability.json > BR21.21 (status GAP) and code-summary.md > Desvios do plano | A regra BR21.21 do Desenho Funcional (atualizar o email do perfil com o email verificado do provedor na entrada) não foi construída. O resumo diz que "o plano não traz" a função necessária e que a decisão ficou em aberto; o `authenticated` só tem UPDATE em `display_name`. A regra continua na lista de regras da unidade e a rastreabilidade a marca como GAP. | Construir a regra (função restrita no banco mais chamada na entrada) ou registrar a dispensa como mudança do Desenho Funcional, aprovada pela pessoa, com a justificativa de que o email nunca diverge. Não deixar o GAP sem dono. | New |
| R-02 | Major | src/proxy.ts > PROTECTED_PREFIXES e SESSION_ONLY_PATHS; src/app/convite/invite-handlers.ts > handleAcceptInvitation | BR21.4 vale para "qualquer página ou ação protegida", mas `/convite` (a ação que entra num organizador compartilhado com uma sessão ativa) não está na lista do proxy e o handler não consulta o aceite pendente (nenhuma ocorrência de aceite no arquivo). Quem tem versão antiga da política pode aceitar o convite sem passar por "Antes de começar". Confirmei só a ausência da checagem no código; não rodei esse caminho. | Aplicar o mesmo bloqueio de aceite pendente à página e à ação de `/convite` (ou registrar por que o convite fica fora, com um teste que o prove), e cobrir com teste. | New |
| R-03 | Minor | code-summary.md > Questão aberta; src/app/nova-senha/actions.ts | O "Criar nova senha" redireciona por Server Action a `/inicio` com aceite pendente, e a pessoa vê o conteúdo de "Antes de começar" sob o endereço do Início (o mesmo efeito já corrigido no "Entrar"). Não há bypass de dados, só o endereço errado, e foi admitido pelo resumo. | Escolher o destino no servidor como em `handleSignIn`, com teste. | New |
| R-04 | Minor | src/proxy.ts > linha `writeSessionMeta(jar, signSessionMeta(meta, secret))`; code-summary.md > Ajuste 4 | O plano pedia recusar a partida sem `SESSION_META_SECRET` de pelo menos 32 caracteres. Hoje só há erro no primeiro uso, e o `signSessionMeta` fica fora de qualquer try, então sem o segredo toda página protegida responde 500. A conferência de configuração em `/api/saude/config` roda só depois do deploy. | Verificar o segredo na partida (por exemplo em `instrumentation.ts`) ou fazer a esteira recusar antes de promover. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run --project unit src/account src/platform src/testing` | PASS: 30 arquivos, 256 testes | Confere com o resumo. |
| `npx vitest run --project unit src/proxy.test.ts ...` (lista do brief, sem `src/app/nova-senha`) | PASS: 25 arquivos, 181 testes | Verde; o resumo cita 27 arquivos e 191 testes porque inclui `src/app/nova-senha`, que não está nesta lista. |
| `npx vitest run --project integration tests/integration/u7` | PASS: 9 arquivos, 76 testes (banco local resetado, migrações da U7 aplicadas) | Confere; as RLS, funções, tarefas e exclusão passam. |
| `node --test scripts/check-auth-config.test.mjs` | PASS: 10 testes | Verde. |
| `npx playwright test e2e/u7` | NÃO RODADO | Precisa da aplicação em execução (`next build` e `next start`); o resumo informa 8 testes verdes. Fica para a pessoa pesar. |

### Summary

A implementação roda verde nos testes de unidade, integração e do script, e o desenho no banco (RLS forçada, sessão viva por transação, exclusão tudo ou nada) é consistente. Os pontos a pesar são a regra BR21.21 não construída e o `/convite` fora do bloqueio de aceite, ambos Major mas dentro do limite de dois; os demais são Minor.
