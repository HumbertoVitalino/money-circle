# Consultas de Registro — Intenção 261206

**Entradas:** `observability-setup-questions.md` (Q1: A), `construction/<unidade>/infrastructure-design/monitoring-design.md` de U1 a U7 e `docs/operacao/observabilidade.md`.

As consultas ficam em `docs/operacao/observabilidade.md`, para que exista uma fonte só. Esta tabela diz qual usar em cada situação.

## Na métrica `private.request_metric` (SQL, dono do banco, pooler em modo de sessão)

| Situação | Consulta |
|---|---|
| O alerta diário avisou | A consulta de "Indicadores do dia", que mostra os 14 dias: a mesma leitura do `scripts/check-daily-indicators.mjs`, por dia |
| Qual tela piorou | As consultas por unidade (U1 a U7 desta intenção), com o p95 por `route` |
| Quais rotas têm erro | `select route, count(*) from private.request_metric where day = <dia> and outcome = 'unexpected' group by route order by 2 desc;` |

A métrica guarda só o dia, a rota, o resultado e a duração: nenhum dado de pessoa (NFR13.5).

## Nos registros da Vercel (Logs, filtro por texto)

| Situação | Filtro |
|---|---|
| Uma pessoa viu "Código: …" | O `correlationId` mostrado |
| Erros inesperados de uma área | `"route":"benefits.` (ou `savings.`, `invoice.`, `income_source.`…) junto com `"outcome":"unexpected"` |
| Séries paradas há muito tempo | `"route":"month.ensure"` e `"level":"warn"` |
| Falha de email de convite | `"route":"invitation.email_failed"` |
| Somas que não fecharam (U4, U5) | `"route":"balance.sum_mismatch"` ou `"invoice.sum_mismatch"` |

**Retenção:** os registros da Vercel ficam o tempo que o plano gratuito guarda, cerca de 1 hora na visão de Logs. A métrica fica 90 dias no banco. Por isso o alerta diário lê a métrica, e não os registros.
