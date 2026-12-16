# Desenho de Monitoramento — U7 Acesso completo, Perfil e exclusão da conta (`u7-account`)

**Entradas:** `observability-design.md`, `reliability-design.md` e `security-design.md` da U7; o monitoramento da U1 (registros estruturados na Vercel, consulta diária em `docs/operacao/observabilidade.md`, rodada pelo dono do banco).

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Exclusões concluídas por dia | `app.account_deletion_log` (consulta SQL) | Informativo | Acompanha o uso do direito de exclusão (FR9.2) |
| Exclusões que falharam por dia | Registros `account.delete` com erro (Vercel) | Qualquer valor acima de 0 é investigado no mesmo dia | Uma exclusão que falha deixa a pessoa sem o direito exercido (NFR13.16) |
| p95 de `account.delete` | Registros `account.delete` (Vercel) | Acima de 3 s investiga; acima de 5 s é falha de NFR1.26 | Fica abaixo do limite de 5 s por comando |
| Última execução de cada tarefa da U7 | `private.job_run_log` e `cron.job_run_details` | Sem execução nas últimas 26 h, ou `ok = false` | Revogação e limpezas dependem delas (NFR14.8, NFR3.32) |
| Pessoas sem perfil há mais de 7 dias | Consulta em `auth.users` sem `user_profile` | Acima de 500 por dois dias seguidos | A limpeza está atrasada (NFR10.17) |
| Pedidos de recuperação e entradas pelo Google | Registros `auth.recovery_request` e `auth.google` (contagem, sem email) | Informativo; erros acima de 10% dos pedidos investigam | Detecta falha do provedor ou do SMTP (NFR9.32) |
| `SESSION_REVOKED` por dia | Registros com esse código | Informativo | Mostra sessões encerradas ainda em uso |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Exclusão falhou | Linha na consulta diária com exclusões que falharam acima de 0 | Alta | Você, ao rodar a consulta diária |
| Tarefa agendada parada | Tarefa da U7 sem execução bem-sucedida nas últimas 26 h | Média | Você, pela consulta diária |
| Configuração do Auth fora do esperado | A conferência do `deliver.yml` falha, ou a execução semanal do `auth-config.yml` falha | Alta (bloqueia a publicação) | A execução falha no GitHub, que avisa você por email |
| Variáveis ou Google ausentes | `/api/saude/config` ou a conferência do Google falham na etapa 7 | Alta | A execução do `deliver.yml` |

Sem serviço de alerta novo; segue a consulta diária da U1.

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| Exclusões concluídas sem falha / exclusões pedidas | 100% (cada falha é investigada) | Diário |
| Tarefas da U7 com execução bem-sucedida no dia | 4 de 4 | Diário |
| Tempo no servidor da exclusão | p95 abaixo de 3 s | 30 dias |

Sem SLO de disponibilidade (NFR9).

## Logs & Tracing

- **Registros:** os registros estruturados da U1 com os prefixos `auth`, `policy` e `account` (observability-design). A lista de chaves permitidas não muda, e o teste do registrador garante que nenhum email, nome, identificador, código ou link entra.
- **Tarefas do banco:** `private.job_run_log` guarda só `job`, `ran_at`, `removed`, `pending` e `ok`.
- **Correlação:** o identificador do `proxy.ts` acompanha cada ação da U7.
- **Painel:** nenhum painel novo; a consulta diária ganha a seção "U7" com as linhas acima.
