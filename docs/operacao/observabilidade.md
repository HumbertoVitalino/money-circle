# Observabilidade

A aplicação escreve uma linha JSON por pedido nos registros da Vercel e guarda, depois de cada resposta, uma métrica em `private.request_metric` (90 dias, sem dados pessoais). Não há serviço de alertas no MVP: confira os indicadores uma vez por dia.

## Linha de registro

```json
{
  "ts": "2026-11-28T15:00:00.000Z",
  "level": "info",
  "correlationId": "9f1c…",
  "route": "transaction.record",
  "outcome": "ok",
  "durationMs": 212
}
```

- **Campos (lista fechada):** `ts`, `level`, `correlationId`, `route`, `outcome` (`ok`, o código do erro de domínio, `RATE_LIMITED`, `email_failed` ou `unexpected`), `errorType` (só em `unexpected` e `email_failed`), `durationMs` e `count` (só um número: na U4, em `month.ensure`; na U5, em `overview.export`). Qualquer outro campo é descartado antes de escrever.
- **Códigos da U4:** `transaction.record` (antes `action:recordTransaction`), `transaction.undo`, `transaction.edit`, `transaction.delete`, `series.edit`, `series.end`, `installment.edit`, `installment.delete`, `card.create`, `card.rename` (nome e dia de fechamento), `card.archive`, `card.restore` e `month.ensure`. Nenhum leva nome de cartão, descrição, valor ou identificador de lançamento, série, compra, cartão ou organizador (NFR7.10, NFR13.11).
- **Garantir o mês (`month.ensure`):** a linha só aparece quando alguma série estava atrasada e traz em `count` quantas ocorrências foram gravadas. Acima de 500 ocorrências numa chamada, a linha sai com `"level":"warn"`: é uma série parada há muito tempo. Para achá-las, filtre os registros da Vercel por `"route":"month.ensure"` e `"level":"warn"`.
- **Códigos da U5:** `overview.month` (o início com o saldo do mês e o Resumo, inclusive a troca de mês), `overview.balances` (os saldos do seletor) e `overview.export` (a exportação em CSV). A linha de `overview.export` traz em `count` só a quantidade de lançamentos do arquivo; o nome do arquivo não é registrado. Nenhum leva valor, saldo, nome de organizador, categoria ou pessoa, descrição ou identificador, e o mês da navegação também não (NFR7.12, NFR13.12).
- **Exportação sem arquivo:** uma falha da exportação aparece como `"route":"overview.export"` com `outcome` igual ao código do erro de domínio ou `unexpected` (com o `errorType`); a pessoa vê "Não foi possível exportar." e nenhum arquivo é entregue pela metade (NFR9.24).
- **Códigos da U3:** `organizer.create`, `organizer.switch`, `organizer.delete`, `invitation.create`, `invitation.resend`, `invitation.cancel`, `invitation.open`, `invitation.accept`, `membership.leave`, `membership.remove` e `invitation.email_failed`. Nenhum leva email, nome, nome de organizador ou código de convite (NFR13.8).
- **Falha de envio de convite:** a linha `invitation.email_failed` traz em `errorType` o tipo da falha do SMTP (`SmtpTimeout`, `SmtpAuth`, `SmtpRejected`, `SmtpUnavailable` ou `SmtpNotConfigured`) e o mesmo identificador de correlação da ação de convidar, para ligar a falha ao pedido.
- **Seguir um pedido:** o identificador de correlação vem no cabeçalho `x-correlation-id` de toda resposta e aparece na mensagem de erro inesperado ("Código: …"). Procure-o nos registros da Vercel (Logs, filtro por texto).

## Saúde

`GET <APP_ORIGIN>/api/saude` responde `200 {"status":"ok"}` com o banco no ar e `503 {"status":"indisponível"}` sem ele. O `deliver.yml` confere depois de cada publicação.

**SMTP (U3):** `GET <APP_ORIGIN>/api/saude/email` com o cabeçalho `x-health-check-token: <HEALTH_CHECK_TOKEN>` abre a conexão SMTP e autentica, sem enviar email nem gastar cota. Responde `200 {"status":"ok"}` ou `503 {"status":"indisponível"}`; sem o token, ou com outro, `401`. O `deliver.yml` confere depois de cada publicação: falha em homologação impede a promoção para `main`; em produção, abre o alerta da etapa 7.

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
    filter (where route in ('action:recordTransaction', 'transaction.record')) as p95_registro_ms,
  count(*) filter (where outcome = 'RATE_LIMITED') as recusas_limitador
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
group by day
order by day desc;
```

| Indicador                                               | Limite que pede investigação    | Requisito         |
| ------------------------------------------------------- | ------------------------------- | ----------------- |
| `taxa_erros_pct`                                        | acima de 1% num dia             | NFR13.5           |
| `p95_registro_ms`                                       | acima de 700 ms                 | NFR13.6, NFR1.3   |
| `recusas_limitador`                                     | mais de 50 num dia              | NFR3.7            |
| Uso do plano gratuito (painéis da Vercel e do Supabase) | acima de 70% de qualquer limite | NFR10.4           |
| `falhas_envio_convite` (consulta abaixo)                | 3 ou mais num dia               | NFR13.10          |
| `emails_convite` (consulta abaixo)                      | perto de 100 num dia (o teto)   | BR10.9, NFR13.10  |
| p95 das ações da U3 (consulta abaixo)                   | acima de 700 ms                 | NFR1.10           |
| p95 das ações da U4 (consulta abaixo)                   | acima de 700 ms                 | NFR1.12           |
| `month.ensure` com aviso (busca abaixo)                 | qualquer um                     | NFR1.13, NFR10.10 |

### Convites e organizadores (U3)

```sql
-- Falhas de envio de convite e p95 das ações da U3, por dia, nos últimos 14 dias.
select
  day,
  count(*) filter (where route = 'invitation.email_failed') as falhas_envio_convite,
  percentile_cont(0.95) within group (order by duration_ms)
    filter (where route ~ '^(organizer|invitation|membership)\.' and route <> 'invitation.email_failed')
    as p95_acoes_u3_ms
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
group by day
order by day desc;

-- Emails de convite enviados no dia (o contador da aplicação, sem dado pessoal). Os contadores
-- de dias anteriores são apagados pela própria contagem: consulte uma vez por dia.
select window_start as dia_utc, count as emails_convite
from private.invite_quota
where kind = 'app'
order by window_start desc;
```

### Lançamentos, recorrentes, parcelados e cartões (U4)

```sql
-- p95 das ações da U4 e quantas vezes o mês precisou ser garantido, por dia, nos últimos 14 dias.
select
  day,
  percentile_cont(0.95) within group (order by duration_ms)
    filter (where route ~ '^(transaction|series|installment|card)\.') as p95_acoes_u4_ms,
  count(*) filter (where route = 'month.ensure') as meses_garantidos,
  percentile_cont(0.95) within group (order by duration_ms)
    filter (where route = 'month.ensure') as p95_garantir_mes_ms
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
group by day
order by day desc;
```

A contagem de ocorrências gravadas fica só na linha de registro (campo `count`), não na métrica. Os avisos de `month.ensure` acima de 500 ocorrências aparecem na busca de avisos da Vercel: filtro por texto `"route":"month.ensure"` com `"level":"warn"`.

## Metas internas (SLO)

| Indicador                                        | Meta             | Janela           |
| ------------------------------------------------ | ---------------- | ---------------- |
| Pedidos sem erro inesperado                      | 99%              | 30 dias corridos |
| Registros com resposta do servidor em até 700 ms | 95%              | 30 dias corridos |
| Conferências pós-publicação aprovadas            | 100% em produção | por publicação   |
