# Desenho de Observabilidade — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** os requisitos não funcionais da U7 (`performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`), `functional-spec.md` e `contract-summary`.

| Requisito | Solução |
|---|---|
| NFR13.15 | O registrador da U1 ganha os prefixos `auth`, `policy` e `account`, com os códigos `auth.google`, `auth.recovery_request`, `auth.password_reset`, `auth.sign_out`, `policy.accept`, `account.give_up` e `account.delete` (duração em ms), gravados pela aplicação. `account.cleanup` não passa pela aplicação: a tarefa agendada grava cada execução em `private.job_run_log` (`job`, `ran_at`, `removed`, `pending`, `ok`, sem pessoa nem identificador), e a consulta diária a lê. A lista de chaves permitidas do registrador não muda: nenhum email, nome, identificador, código ou link entra. |
| NFR13.16 | A consulta diária em `docs/operacao/observabilidade.md`, rodada pelo dono do banco, ganha: exclusões concluídas no dia (contagem de `account_deletion_log`), exclusões que falharam e p95 da exclusão (a partir das métricas `account.delete`), a última execução de cada tarefa da U7 (`private.job_run_log` para `revoke_idle_sessions`, `cleanup_unactivated_users`, `purge_deletion_log` e `purge_recovery_link_use`, conferido também em `cron.job_run_details`) e quantas pessoas sem perfil com mais de 7 dias esperam a limpeza. Fontes: as contagens de exclusões concluídas, as tarefas e a fila vêm do banco, pela consulta SQL do dono; as exclusões que falharam e o p95 de `account.delete` vêm dos registros estruturados da aplicação na Vercel, pela consulta de registros já usada na consulta diária da U1. Tudo como números e estados. |
| NFR11.10 | O `npm run verify` roda os testes novos de unidade, integração e o ponta a ponta da exclusão; o piso de 80% continua. |

**Correlação:** as ações da U7 usam o identificador de correlação do `proxy.ts` (NFR13.2) como as demais.

**Alertas:** nenhum alerta novo; a consulta diária é o ponto de verificação, como nas unidades anteriores.
