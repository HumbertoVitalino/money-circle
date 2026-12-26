# Desenho de Monitoramento — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:** `observability-design.md`, `reliability-design.md`, `performance-design.md`, `security-design.md`, `scalability-design.md` e `logical-components.md` da U3; `functional-spec.md`; `components` e `contract-summary`. O monitoramento da U1 continua.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Duração das ações de organizador, convite e membros | `private.request_metric` | p95 até 700 ms (NFR1.10) | Detecta lentidão das ações novas |
| Emails de convite enviados no dia | `private.invite_quota` (contador da aplicação) | 100 por dia (teto de BR10.9) | Mostra quanto da cota do provedor os convites usam |
| Falhas de envio de convite | `private.request_metric`, rota `invitation.email_failed`, contada por dia | 3 ou mais no mesmo dia | Indica provedor fora do ar, cota esgotada ou credencial errada |
| Conferência de SMTP | `/api/saude/email`, na etapa 7 do `deliver.yml` | Qualquer "indisponível" | Prova a saída SMTP e as credenciais antes de produção |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Conferência de SMTP falhou | `/api/saude/email` responde "indisponível" depois de uma publicação | P2 em homologação (bloqueia a promoção); P1 em produção | O alerta da etapa 7 da U1 |
| Falhas de envio no dia | 3 ou mais `invitation.email_failed` no dia | P3 | A conferência diária manual da U1 |

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| Ações da U3 abaixo de 700 ms no servidor | 95% | Diário, pela consulta da U1 sobre `private.request_metric` |

## Logs & Tracing

- Os registros estruturados da U1, com os códigos novos de `observability-design.md`, sem email, nome, nome de organizador nem código de convite (NFR13.8).
- O identificador de correlação de cada pedido acompanha o envio do email, para ligar uma falha de envio à ação.
- Sem rastreamento distribuído: a aplicação é uma só.
- Sem painel novo.
