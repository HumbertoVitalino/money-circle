# Observabilidade

A aplicação escreve uma linha JSON por pedido nos registros da Vercel e guarda, depois de cada resposta, uma métrica em `private.request_metric` (90 dias, sem dados pessoais). Não há serviço de alertas no MVP: confira os indicadores uma vez por dia.

## Linha de registro

```json
{
  "ts": "2026-11-28T15:00:00.000Z",
  "level": "info",
  "correlationId": "9f1c…",
  "route": "action:recordTransaction",
  "outcome": "ok",
  "durationMs": 212
}
```

- **Campos (lista fechada):** `ts`, `level`, `correlationId`, `route`, `outcome` (`ok`, o código do erro de domínio, `RATE_LIMITED` ou `unexpected`), `errorType` (só em `unexpected`) e `durationMs`. Qualquer outro campo é descartado antes de escrever.
- **Seguir um pedido:** o identificador de correlação vem no cabeçalho `x-correlation-id` de toda resposta e aparece na mensagem de erro inesperado ("Código: …"). Procure-o nos registros da Vercel (Logs, filtro por texto).

## Saúde

`GET <APP_ORIGIN>/api/saude` responde `200 {"status":"ok"}` com o banco no ar e `503 {"status":"indisponível"}` sem ele. O `deliver.yml` confere depois de cada publicação.

## Indicadores do dia

Rode pela CLI, com a credencial do dono do banco (pooler em modo de sessão), por exemplo:

```bash
psql "$BACKUP_DB_URL" -f consulta.sql
```

com esta consulta:

```sql
-- Por dia (fuso de Brasília), nos últimos 14 dias.
select
  day,
  count(*) as pedidos,
  round(100.0 * count(*) filter (where outcome = 'unexpected') / nullif(count(*), 0), 2) as taxa_erros_pct,
  percentile_cont(0.95) within group (order by duration_ms)
    filter (where route = 'action:recordTransaction') as p95_registro_ms,
  count(*) filter (where outcome = 'RATE_LIMITED') as recusas_limitador
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
group by day
order by day desc;
```

| Indicador                                               | Limite que pede investigação    | Requisito       |
| ------------------------------------------------------- | ------------------------------- | --------------- |
| `taxa_erros_pct`                                        | acima de 1% num dia             | NFR13.5         |
| `p95_registro_ms`                                       | acima de 700 ms                 | NFR13.6, NFR1.3 |
| `recusas_limitador`                                     | mais de 50 num dia              | NFR3.7          |
| Uso do plano gratuito (painéis da Vercel e do Supabase) | acima de 70% de qualquer limite | NFR10.4         |

## Metas internas (SLO)

| Indicador                                        | Meta             | Janela           |
| ------------------------------------------------ | ---------------- | ---------------- |
| Pedidos sem erro inesperado                      | 99%              | 30 dias corridos |
| Registros com resposta do servidor em até 700 ms | 95%              | 30 dias corridos |
| Conferências pós-publicação aprovadas            | 100% em produção | por publicação   |
