# Observabilidade

A aplicação escreve uma linha JSON por pedido nos registros da Vercel e guarda, depois de cada resposta, uma métrica em `private.request_metric` (90 dias, sem dados pessoais). Em produção, dois alertas automáticos avisam por email (seção "Alertas de produção"). Em homologação, as conferências de cada entrega fazem esse papel.

## Alertas de produção

Escolhidos na intenção 261206 (Observability Setup, Q1), para a abertura da produção. Os limites ficam abaixo dos das "Metas internas (SLO)", para dar tempo de agir antes de a meta ser rompida.

| Alerta              | O que olha                                                                                                                                                | Quando avisa                                                                                                                                 | Como avisa                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Produção fora do ar | Um monitor externo chama `https://<domínio de produção>/api/saude` a cada 5 minutos                                                                       | 2 falhas seguidas (cerca de 10 minutos sem `200`)                                                                                            | Email do monitor                                                                                   |
| Indicadores do dia  | O fluxo `indicators.yml`, todo dia às 08:00 de Brasília, lê os pedidos do dia anterior em `private.request_metric` (`scripts/check-daily-indicators.mjs`) | Erros inesperados acima de **0,5%** dos pedidos, com pelo menos 3 erros; ou p95 do registro acima de **600 ms**, com pelo menos 20 registros | O GitHub manda email quando o fluxo agendado falha; o resumo da execução traz só os números do dia |

- **Fora do Brasil:** nenhum dos dois envia dados de pessoas para fora. O monitor só chama a URL de saúde, e o fluxo só lê totais do dia.
- **Quando os alertas começam a valer:** o fluxo agendado só roda na branch `main`, que é onde o ambiente `producao` é liberado. Ele passa a valer na primeira promoção. Para rodar à mão: **Actions → indicators → Run workflow**, em `main`.
- **Para criar o monitor (uma vez, depois que a produção estiver no domínio):**
  1. Crie uma conta gratuita num monitor de disponibilidade (por exemplo UptimeRobot) com o seu email.
  2. Crie um monitor HTTP(s) de `https://orcabeto.com.br/api/saude`, a cada 5 minutos, que procure a palavra-chave `"ok"` na resposta.
  3. Configure o aviso para depois de 2 falhas seguidas, mande para o seu email e teste o envio.
- **Quando um alerta chega:** siga `docs/operacao/incidentes.md`.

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

- **Campos (lista fechada):** `ts`, `level`, `correlationId`, `route`, `outcome` (`ok`, o código do erro de domínio, `RATE_LIMITED`, `email_failed` ou `unexpected`), `errorType` (só em `unexpected` e `email_failed`), `durationMs` e `count` (só um número: na U4, em `month.ensure`; na U5, em `overview.export`; na U6, em `split.freeze`). Qualquer outro campo é descartado antes de escrever.
- **Códigos da U4:** `transaction.record` (antes `action:recordTransaction`), `transaction.undo`, `transaction.edit`, `transaction.delete`, `series.edit`, `series.end`, `installment.edit`, `installment.delete`, `card.create`, `card.rename` (nome e dia de fechamento; desde a intenção 261206, U5, chama-se `card.update`, e o histórico de 90 dias de `private.request_metric` guarda os dois nomes), `card.archive`, `card.restore` e `month.ensure`. Nenhum leva nome de cartão, descrição, valor ou identificador de lançamento, série, compra, cartão ou organizador (NFR7.10, NFR13.11).
- **Garantir o mês (`month.ensure`):** a linha só aparece quando alguma série estava atrasada e traz em `count` quantas ocorrências foram gravadas. Acima de 500 ocorrências numa chamada, a linha sai com `"level":"warn"`: é uma série parada há muito tempo. Para achá-las, filtre os registros da Vercel por `"route":"month.ensure"` e `"level":"warn"`.
- **Códigos da U5:** `overview.month` (o início com o saldo do mês e o Resumo, inclusive a troca de mês), `overview.balances` (os saldos do seletor) e `overview.export` (a exportação em CSV). A linha de `overview.export` traz em `count` só a quantidade de lançamentos do arquivo; o nome do arquivo não é registrado. Nenhum leva valor, saldo, nome de organizador, categoria ou pessoa, descrição ou identificador, e o mês da navegação também não (NFR7.12, NFR13.12).
- **Exportação sem arquivo:** uma falha da exportação aparece como `"route":"overview.export"` com `outcome` igual ao código do erro de domínio ou `unexpected` (com o `errorType`); a pessoa vê "Não foi possível exportar." e nenhum arquivo é entregue pela metade (NFR9.24).
- **Códigos da U6:** `split.view` (a aba Divisão, inclusive a troca de mês), `income.save` (informar ou alterar a renda), `income.visibility` (quem vê o valor), `income.consent_withdraw` ("Parar de usar minha renda"), `transaction.split_mode` (a marca "Dividida / Individual" mudada sozinha na edição; deixou de existir na intenção 261206, U3, trocado por `transaction.ownership`) e `split.freeze` (o congelamento dos meses fechados quando um membro sai, é removido, exclui a conta ou retira o consentimento). A linha de `split.freeze` traz em `count` só a quantidade de meses congelados naquela saída. Nenhum leva renda, proporção, cota, total dividido, nome, mês ou identificador de pessoa, participação ou organizador (NFR7.14, NFR13.13).
- **Códigos da renda do perfil (intenção 261206, U1):** `income_source.create` (nova fonte), `income_source.change` (mudar o valor a partir do mês), `income_source.end` (encerrar a partir de um mês), `income_source.delete` (excluir a fonte) e `split.consent` (aceitar usar a renda do perfil numa Divisão). O `income.save` deixou de existir com a renda por participação; `split.view`, `income.visibility`, `income.consent_withdraw` e `split.freeze` continuam (o `transaction.split_mode` continuou até a U3 desta intenção). Nenhum leva valor, nome de fonte, mês, renda, proporção ou identificador de pessoa, fonte, participação ou organizador (NFR7.3).
- **Códigos das entradas do mês (intenção 261206, U2):** `income_source.adjust` (salvar as entradas de um mês, todas as linhas de uma vez), `income_source.clear_adjustment` ("Voltar ao padrão" sozinho), `income_one_off.add` (lançar uma entrada avulsa) e `income_one_off.remove` (excluir uma entrada avulsa). Cada linha traz só o código e o `outcome` (`ok`, o código do erro de domínio ou `unexpected`); nenhuma leva valor, mês, data, nome de fonte, descrição ou identificador de pessoa, fonte ou entrada, e nenhuma sai como `unknown` (BR4.2, NFR7.9, NFR7.10). Para ver só as entradas avulsas nos registros da Vercel, filtre por `"route":"income_one_off.`.
- **Códigos de "de quem é" e da confirmação (intenção 261206, U3):** `transaction.ownership` (mudar "De quem é" sozinho na edição, e a decisão de quem lançou sobre um gasto recusado: "Fica só minha" ou "Dividir"), `transaction.confirm` ("Confirmar" da pessoa nomeada) e `transaction.refuse` ("Recusar"). Eles substituem o `transaction.split_mode` da primeira entrega. Cada linha traz só o código e o `outcome` (`ok`, `VALIDATION`, `NOT_FOUND`, `CONFLICT` ou `unexpected`); nenhuma leva valor, descrição, nome, escolha, resposta, revisão ou identificador de pessoa, participação, gasto ou organizador (NFR7.12, NFR7.13). A recusa automática na saída do organizador não tem linha própria: ela roda na mesma transação da saída e, se falhar, a saída inteira é desfeita e aparece como `"route":"membership.leave"` ou `"membership.remove"` com `outcome` igual a `unexpected` (NFR3.18).
- **Como ler `CONFLICT` e `unexpected` na U3:** `CONFLICT` em `transaction.confirm` ou `transaction.refuse` é esperado de vez em quando: a pessoa respondeu um gasto que já tinha sido respondido, ou que mudou (valor, data ou dono) depois que ela abriu a tela, e viu "Este gasto já foi respondido. Atualize a página." ou "O gasto mudou depois que você abriu. Confira o valor e responda de novo." Também aparece quando duas respostas ao mesmo grupo (uma série ou uma compra parcelada) chegam juntas. Só pede investigação quando cresce muito num dia (por exemplo, mais de 20). `unexpected` nesses códigos nunca é esperado: procure o identificador de correlação da linha (o `errorType` diz o tipo da falha) e trate como erro (NFR7.15).
- **Congelamento que falhou:** o congelamento roda na mesma transação que encerra a participação; se ele falhar, a saída, a remoção ou a retirada do consentimento é desfeita e aparece como `"route":"membership.leave"`, `"membership.remove"` ou `"income.consent_withdraw"` com `outcome` igual a `unexpected` (com o `errorType`). Nada fica congelado pela metade (BR20.9, BR20.13).
- **Códigos do saldo e do painel (intenção 261206, U4):** `starting_wealth.set` (informar ou mudar o patrimônio; a linha traz `created`: `true` na primeira vez, `false` numa mudança), `welcome.defer` ("Fazer depois" nas boas-vindas), `dashboard.read` (a leitura de um bloco do painel, uma linha por bloco, com `block`: `balance`, `pending`, `organizers`, `categories` ou `expenses`), `balance.sum_mismatch` (as quatro somas do mês não fecharam), `balance.overflow` (uma soma passou do inteiro seguro) e `balance.summary_save_failed` (o resumo guardado por mês não pôde ser gravado depois do cálculo; a pessoa recebe o saldo certo mesmo assim, e a próxima leitura calcula de novo). Os campos novos só saem nos códigos a que pertencem: `block` em `dashboard.*`, `created` em `starting_wealth.*`, e `month` (o mês `AAAA-MM`) e `organizerIds` (até 20 identificadores de organizador) só nos defeitos `balance.*`, para achar o mês e os organizadores do cálculo que falhou. Nenhuma linha leva valor, saldo, patrimônio, renda, cota, nome, descrição ou identificador de pessoa (NFR7.17 a NFR7.20). As linhas dos blocos de um mesmo painel têm o mesmo identificador de correlação.
- **Como ler os códigos da U4:** `balance.sum_mismatch`, `balance.overflow` e `unexpected` em `dashboard.read` nunca são esperados: o bloco mostra "Não foi possível carregar…" com [Tentar de novo] e o código, enquanto os outros blocos continuam. Procure o identificador de correlação da linha e trate como erro. `balance.summary_save_failed` isolado não é um erro para a pessoa (o saldo foi calculado e mostrado), mas, se aparecer todo dia, o resumo deixou de ser gravado e o painel fica mais lento: investigue o `errorType` e, se for preciso, apague o resumo da pessoa (`volta-atras.md`, "Saldo e painel (U4)").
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
| `p95_divisao_ms` (consulta abaixo)                      | acima de 400 ms                 | NFR1.21, NFR1.1   |
| `p95_fontes_ms` (consulta abaixo)                       | acima de 300 ms                 | NFR1.3 (U1)       |
| `organizers` da métrica de sucesso (consulta abaixo)    | acompanhar a tendência          | NFR13.14, BR20.14 |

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

### Divisão proporcional à renda (U6) e renda do perfil (intenção 261206, U1)

```sql
-- p95 da aba Divisão e das ações das fontes de renda (criar, mudar, encerrar e excluir), e
-- quantas saídas congelaram meses, por dia, nos últimos 14 dias.
select
  day,
  percentile_cont(0.95) within group (order by duration_ms)
    filter (where route = 'split.view') as p95_divisao_ms,
  percentile_cont(0.95) within group (order by duration_ms)
    filter (where route like 'income_source.%') as p95_fontes_ms,
  count(*) filter (where route = 'split.freeze') as congelamentos,
  count(*) filter (where (route ~ '^(split|income)\.' or route like 'income_source.%')
                     and outcome = 'unexpected') as erros_renda_divisao
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
group by day
order by day desc;
```

A quantidade de meses de cada congelamento fica só na linha de registro (campo `count` de `"route":"split.freeze"`), não na métrica.

#### Entradas do mês (intenção 261206, U2)

```sql
-- p95 do salvar das entradas de um mês, de "Voltar ao padrão" e das entradas avulsas (lançar e
-- excluir), e quantas falharam, por dia, nos últimos 14 dias.
select
  day,
  percentile_cont(0.95) within group (order by duration_ms)
    filter (where route in ('income_source.adjust', 'income_source.clear_adjustment'))
    as p95_ajustes_ms,
  percentile_cont(0.95) within group (order by duration_ms)
    filter (where route like 'income_one_off.%') as p95_avulsas_ms,
  count(*) filter (where route like 'income_one_off.%') as acoes_avulsas,
  count(*) filter (where (route in ('income_source.adjust', 'income_source.clear_adjustment')
                          or route like 'income_one_off.%')
                     and outcome = 'unexpected') as erros_entradas
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
group by day
order by day desc;
```

As metas de U2 (até 300 ms no servidor em 95% das vezes para abrir as entradas do mês, salvar, lançar e excluir uma avulsa e ler os totais de 12 meses, NFR1.10 a NFR1.12) são aplicadas nos testes de desempenho (`tests/integration/u2-income/performance.test.ts`), que rodam no CI. Em operação, o p95 é conferido por esta consulta, rodada à mão, sem alerta (R-02 da revisão da infraestrutura de U2): acima de 300 ms em `p95_ajustes_ms` ou `p95_avulsas_ms` por dois dias seguidos pede investigação.

**Métrica de sucesso (NFR13.14, BR20.14, AC5.4.3).** Quantos organizadores têm dois meses seguidos com a divisão fechada. Um mês conta como fechado quando está congelado, ou quando todos os membros ativos hoje (2 ou mais) deram o consentimento no organizador e têm uma fonte de renda no perfil em vigor naquele mês (intenção 261206, U1), e o total dividido é maior que zero. A pessoa responsável pela operação roda a consulta no editor SQL do Supabase (ou pela CLI, como acima) com o papel do dono do banco, que contorna o Row Level Security; ela só lê e devolve apenas um número, sem renda, valor, nome ou identificador. Abrir a Divisão não grava nada para esta métrica. O teste de integração `tests/integration/u6/server.test.ts` roda a mesma consulta e confere que a resposta é só esse número.

```sql
with members as (
  select organizer_id, count(*) as active
  from app.membership where status = 'active' group by organizer_id
), totals as (
  select t.organizer_id, to_char(t.occurred_on, 'YYYY-MM') as month, sum(t.amount_cents) as split
  from app.transaction t
  where t.kind = 'expense' and t.ownership = 'split'
  group by t.organizer_id, to_char(t.occurred_on, 'YYYY-MM')
), ready as (
  select t.organizer_id, t.month, count(*) as ready
  from totals t
  join app.membership m on m.organizer_id = t.organizer_id and m.status = 'active'
  join app.income_sharing_settings st on st.membership_id = m.id
  where exists (
    select 1 from app.income_source s
    where s.person_id = m.person_id
      and s.start_month <= to_date(t.month || '-01', 'YYYY-MM-DD')
      and (s.end_month is null or s.end_month >= to_date(t.month || '-01', 'YYYY-MM-DD'))
  )
  group by t.organizer_id, t.month
), closed as (
  select s.organizer_id, s.month from app.split_snapshot s
  union
  select r.organizer_id, r.month
  from ready r
  join members mb on mb.organizer_id = r.organizer_id and mb.active >= 2 and r.ready = mb.active
  join totals t on t.organizer_id = r.organizer_id and t.month = r.month and t.split > 0
)
select count(distinct c.organizer_id)::int as organizers
from closed c
join closed n
  on n.organizer_id = c.organizer_id
 and to_date(n.month || '-01', 'YYYY-MM-DD') = to_date(c.month || '-01', 'YYYY-MM-DD') + interval '1 month';
```

Desde a intenção 261206 (U3), a Divisão conta só os gastos "Dividida" (`ownership = 'split'`); a consulta acima já usa essa coluna.

#### De quem é e confirmação (intenção 261206, U3)

```sql
-- Resultado das ações de "de quem é" e da confirmação, por dia e por outcome, nos últimos 14 dias.
select
  day,
  route,
  outcome,
  count(*) as pedidos,
  percentile_cont(0.95) within group (order by duration_ms) as p95_ms
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
  and route in ('transaction.ownership', 'transaction.confirm', 'transaction.refuse')
group by day, route, outcome
order by day desc, route, outcome;

-- Todas as ações de lançamento, por outcome, no mesmo período (para comparar a U3 com o resto).
select route, outcome, count(*) as pedidos
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
  and route like 'transaction.%'
group by route, outcome
order by route, outcome;
```

As metas de U3 (até 300 ms no servidor em 95% das vezes para registrar, editar, mudar "De quem é", confirmar ou recusar e ler as listas de pendentes e recusados; até 400 ms para as somas de "minha parte" de 12 meses, NFR1.19 a NFR1.24) são aplicadas nos testes de desempenho (`tests/integration/u3-ownership/performance.test.ts`), que rodam no CI. Em operação, a primeira consulta é rodada à mão, sem alerta: `p95_ms` acima de 300 ms por dois dias seguidos, `unexpected` em qualquer quantidade ou `CONFLICT` acima de 20 num dia pedem investigação (veja "Como ler `CONFLICT` e `unexpected` na U3" acima).

#### Saldo e painel (intenção 261206, U4)

As métricas guardam só o código, o `outcome` e a duração: o bloco (`block`) fica só na linha de registro da Vercel. Por isso há duas leituras.

```sql
-- Ações e leituras da U4 por dia e outcome, com o p95, nos últimos 14 dias.
select
  day,
  route,
  outcome,
  count(*) as pedidos,
  percentile_cont(0.95) within group (order by duration_ms) as p95_ms
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
  and (route like 'dashboard.%' or route like 'starting_wealth.%' or route like 'welcome.%'
       or route like 'balance.%')
group by day, route, outcome
order by day desc, route, outcome;

-- Taxa de unexpected do painel por dia (todas as leituras de bloco juntas).
select
  day,
  count(*) filter (where outcome = 'unexpected') as unexpected,
  count(*) as leituras,
  round(100.0 * count(*) filter (where outcome = 'unexpected') / count(*), 2) as taxa_pct
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
  and route = 'dashboard.read'
group by day
order by day desc;
```

**Defeitos do cálculo:** `balance.sum_mismatch`, `balance.overflow` e `balance.summary_save_failed` são só linhas de registro, sem métrica própria. Um defeito de soma ou estouro aparece nas métricas como `unexpected` de `dashboard.read` (o bloco que caiu) e, nos registros da Vercel, como a linha `"route":"balance.sum_mismatch"` ou `"route":"balance.overflow"` com o mesmo identificador de correlação; `balance.summary_save_failed` sai com `"level":"warn"`.

**Por bloco:** nos registros da Vercel (Logs), filtre por `"route":"dashboard.read"` e `"outcome":"unexpected"`; cada linha diz o bloco em `block`. Para a taxa de um bloco, compare a contagem com o filtro `"block":"balance"` (ou `pending`, `organizers`, `categories`, `expenses`) com e sem `"outcome":"unexpected"`. Para um defeito do cálculo, filtre por `"route":"balance.` e leia `month` e `organizerIds` da linha (NFR7.19, NFR7.21).

As metas de U4 (o saldo do mês em até 1 s no servidor em 95% das vezes com 36 meses e 3 organizadores, NFR1.32; os blocos de 300 ms a 600 ms, NFR1.33 a NFR1.38; o LCP do painel em até 3.000 ms, NFR1.40) são aplicadas no CI, nos testes de desempenho (`tests/integration/u4-balance/performance.test.ts`) e na etapa "painel (Lighthouse)" do `npm run verify`, e em homologação, no Lighthouse do `conferir` sobre a conta de teste semeada. Em operação, as consultas acima são rodadas à mão, sem alerta: `p95_ms` de `dashboard.read` acima de 1.000 ms por dois dias seguidos, `unexpected` em qualquer quantidade, ou qualquer `balance.sum_mismatch` ou `balance.overflow` pedem investigação.

#### Cartões, fatura, pagamento e repasse (intenção 261206, U5)

Os cartões saíram do Perfil para a tela Cartões (`/cartoes`), e cada cartão tem a sua fatura (`/cartoes/<id>/fatura?mes=AAAA-MM`). As ações e a leitura da fatura gravam uma linha de registro e uma métrica cada (NFR7.22, NFR7.23).

| Código                                               | Quando                                                                   | Campos próprios                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------- |
| `card.create`                                        | criar um cartão                                                          | `cardId`                                                |
| `card.update`                                        | alterar nome ou dia de fechamento (antes `card.rename`)                  | `cardId`                                                |
| `card.archive`, `card.restore`                       | arquivar e reativar                                                      | `cardId`                                                |
| `card_share.invite`                                  | convidar alguém para o cartão                                            | `cardId`                                                |
| `card_share.answer`                                  | aceitar ou recusar o convite                                             | `cardId`, `accepted` (`true` ou `false`)                |
| `card_share.cancel`                                  | o dono cancela o convite                                                 | `cardId`                                                |
| `card_share.end`                                     | o dono para de compartilhar ou a convidada sai                           | `cardId`, `endReason` (`owner-stopped` ou `guest-left`) |
| `card_share.auto_end`                                | o fim automático quando as duas pessoas deixam de dividir um organizador | `cardId`, `endReason` (`no-shared-organizer`)           |
| `invoice.read`                                       | abrir a fatura de um mês                                                 | `cardId`, `month`                                       |
| `invoice_payment.record`, `invoice_payment.delete`   | registrar e apagar um pagamento                                          | `cardId`, `month`; `replayed` só no registro            |
| `invoice_transfer.record`, `invoice_transfer.delete` | registrar e apagar um repasse                                            | `cardId`, `month`; `replayed` só no registro            |

- **O que nunca vai para o registro:** valores, nome de cartão, de pessoa ou de organizador, descrição, e identificador de pessoa, organizador, lançamento, pagamento ou repasse. `cardId` e `month` são os únicos identificadores, e só nos códigos acima; em qualquer outra rota o registrador os descarta (NFR7.22, NFR13).
- **Resultados:** `ok`, `VALIDATION`, `NOT_FOUND`, `CONFLICT` e `unexpected` (com o `errorType`), como nas outras unidades (NFR7.25).
- **Como ler `CONFLICT`:** num convite, o cartão já tem um convite ou compartilhamento aberto; numa resposta, o convite já não estava esperando (foi cancelado ou já respondido em outra aba). Num registro de pagamento ou repasse, `CONFLICT` é a mesma chave de idempotência usada com outros dados (`idempotency.mismatch`), o que indica um defeito da tela, não um clique repetido.
- **Como ler `replayed`:** `"replayed":true` em `invoice_payment.record` ou `invoice_transfer.record` é o mesmo envio chegando de novo (dois toques, rede que repetiu o pedido); o banco devolveu o registro que já existia e nada foi gravado duas vezes. Muitos `replayed` seguidos de uma pessoa só pedem olhar a tela, não o banco.
- **Fatura que não fecha (NFR7.24):** a leitura sai como `invoice.read` com `unexpected`, e o defeito aparece numa linha de nível `error` com `"route":"invoice.sum_mismatch"`, o `cardId` e o `month`, com o mesmo identificador de correlação. Ela é só linha de registro, sem métrica própria. Nos registros da Vercel, a busca por texto `invoice.sum_mismatch` acha o defeito.
- **Fim automático:** filtre os registros da Vercel por `"route":"card_share.auto_end"` para ver os compartilhamentos encerrados porque as duas pessoas deixaram de dividir um organizador.

```sql
-- Taxa de unexpected e p95 da fatura e das ações de U5, por dia, nos últimos 14 dias.
select day, route,
  count(*) filter (where outcome = 'unexpected') as unexpected,
  count(*) as pedidos,
  round(100.0 * count(*) filter (where outcome = 'unexpected') / count(*), 2) as taxa_pct,
  percentile_cont(0.95) within group (order by duration_ms) as p95_ms
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
  and (route like 'invoice%' or route like 'card.%' or route like 'card_share.%')
group by day, route order by day desc, route;
```

**Conferência dos compartilhamentos depois de uma volta atrás.** Rodada pelo dono do banco, só em leitura, depois de publicar U5 de novo (ver `volta-atras.md`, "Cartões compartilhados (U5)"). Conta os `card_share` `invited` ou `active` cujas duas pessoas já não dividem um organizador compartilhado ativo. Fora de uma volta atrás, o resultado é sempre zero, porque o fim automático roda na mesma transação da saída do organizador.

```sql
select s.status, count(*) as compartilhamentos
from app.card_share s
where s.status in ('invited', 'active')
  and not exists (
    select 1
    from app.membership a
    join app.membership b on b.organizer_id = a.organizer_id
    join app.organizer o on o.id = a.organizer_id
    where o.kind = 'shared'
      and a.person_id = s.owner_person_id and a.status = 'active'
      and b.person_id = s.guest_person_id and b.status = 'active')
group by s.status;
```

As metas de U5 (a fatura em até 1 s no servidor em 95% das vezes, para o dono e a convidada, com 300 compras e 36 meses, NFR1.47; a lista de cartões, NFR1.48; a conferência do cartão ao lançar, NFR1.49; as ações, NFR1.50; Pendências com convites em até 600 ms, NFR1.37; o LCP da fatura em até 3.000 ms, NFR1.52) são aplicadas no CI, nos testes de desempenho (`tests/integration/u5-cards/performance.test.ts`) e na etapa "painel e fatura (Lighthouse)" do `npm run verify`, e em homologação, no Lighthouse do `conferir` sobre o "Cartão (referência)" da conta de teste semeada. Em operação, as consultas acima são rodadas à mão, sem alerta: `p95_ms` de `invoice.read` acima de 1.000 ms por dois dias seguidos, `unexpected` em qualquer quantidade, qualquer `invoice.sum_mismatch` ou uma conferência dos compartilhamentos diferente de zero pedem investigação.

#### Caixinhas (intenção 261206, U6)

As caixinhas ficam na tela Investimentos (`/investimentos`), aberta pelo bloco "Investimentos" do painel. Cada ação e a leitura das caixinhas gravam uma linha de registro e uma métrica (NFR7.27, NFR7.28).

| Código                                   | Quando                                                  | Campos próprios       |
| ---------------------------------------- | ------------------------------------------------------- | --------------------- |
| `savings.list`                           | ler as caixinhas (tela Investimentos e bloco do painel) | nenhum                |
| `savings.create`                         | criar uma caixinha                                      | `boxId`               |
| `savings.rename`, `savings.update_value` | renomear e atualizar o valor                            | `boxId`               |
| `savings.archive`, `savings.restore`     | arquivar e restaurar                                    | `boxId`               |
| `savings.invest`, `savings.redeem`       | aplicar e resgatar                                      | `boxId`               |
| `savings.delete_movement`                | apagar uma aplicação ou um resgate                      | `boxId`, `movementId` |
| `savings.movements`                      | ler uma página do histórico de uma caixinha             | `boxId`               |

- **O que nunca vai para o registro:** nome de caixinha, valores (aplicação, resgate, valor da caixinha, saldo, patrimônio) e email. `boxId` e `movementId` são os únicos identificadores, e só nos códigos `savings.*`; em qualquer outra rota o registrador os descarta (NFR7.27).
- **Resultados:** `ok`, `VALIDATION`, `NOT_FOUND`, `CONFLICT` e `unexpected` (com o `errorType`), como nas outras unidades. Um resgate acima do valor da caixinha sai como `VALIDATION` em `savings.redeem`, sem valor (NFR7.29); contar essas linhas mostra quantas vezes acontece.
- **Como ler `CONFLICT`:** numa aplicação ou num resgate, a caixinha está arquivada; ao arquivar, a caixinha ainda tem valor; ao restaurar ou renomear, o nome repete o de outra caixinha não arquivada; ao apagar um movimento, a caixinha ficaria negativa. Na criação, `CONFLICT` também é o limite de 100 caixinhas.
- **Filtro nos registros da Vercel:** `"route":"savings.` acha todas as linhas de U6.

```sql
-- Taxa de unexpected e p95 das ações e leituras de U6, por dia, nos últimos 14 dias.
select day, route,
  count(*) filter (where outcome = 'unexpected') as unexpected,
  count(*) as pedidos,
  round(100.0 * count(*) filter (where outcome = 'unexpected') / count(*), 2) as taxa_pct,
  percentile_cont(0.95) within group (order by duration_ms) as p95_ms
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
  and route like 'savings.%'
group by day, route order by day desc, route;
```

**Tamanho das tabelas das caixinhas (NFR1.63).** Rodada pelo dono do banco, só em leitura, uma vez por mês, junto com o tamanho do banco que o painel do Supabase mostra. Pela estimativa do desenho, cada movimento ocupa menos de 200 bytes com os índices, e mil pessoas aplicando e resgatando 10 vezes por mês somam menos de 25 MB por ano, longe dos 500 MB do plano gratuito. Nenhuma tabela de U6 cresce sem uma ação da pessoa.

```sql
select relname as tabela,
  pg_size_pretty(pg_total_relation_size(c.oid)) as tamanho_com_indices,
  c.reltuples::bigint as linhas_estimadas
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'app' and relname in ('savings_box', 'savings_movement');
```

As metas de U6 (as somas por mês em até 100 ms no servidor em 95% das vezes com 36 meses, NFR1.58; as ações em até 300 ms, NFR1.59; o histórico em páginas de 50, NFR1.64) são aplicadas no CI, nos testes de desempenho e de plano (`tests/integration/u6-savings/performance.test.ts` e `plans.test.ts`). A tela Investimentos (R13) é medida no CI pelo teste ponta a ponta `e2e/u6-savings/performance.spec.ts`, com 4G simulado e 20 caixinhas (NFR1.61); o Lighthouse de homologação continua medindo o painel e a fatura, e o bloco "Investimentos" entra no painel medido, porque a conta de teste semeada tem duas caixinhas de referência (NFR1.62). Em operação, as consultas acima são rodadas à mão, sem alerta: `p95_ms` de `savings.list` acima de 300 ms por dois dias seguidos ou `unexpected` em qualquer quantidade pedem investigação.

#### Intenção 261206, U7: VR/VA

Os benefícios ficam na tela VR/VA (`/vr-va`), aberta pelo bloco "VR/VA" do painel. Cada ação e cada leitura dos benefícios gravam uma linha de registro e uma métrica (NFR7.30, NFR7.31). O "Pago com" de um gasto não tem código próprio: ele sai nas linhas de `transaction.record` e `transaction.edit`, sem o benefício.

| Código                                 | Quando                                           | Campos próprios           |
| -------------------------------------- | ------------------------------------------------ | ------------------------- |
| `benefits.list`                        | ler os benefícios (tela VR/VA e bloco do painel) | nenhum                    |
| `benefits.create`                      | cadastrar um benefício                           | `benefitId`               |
| `benefits.rename`                      | renomear                                         | `benefitId`               |
| `benefits.archive`, `benefits.restore` | arquivar e restaurar                             | `benefitId`               |
| `benefits.recharge`                    | registrar uma recarga                            | `benefitId`, `rechargeId` |
| `benefits.delete_recharge`             | apagar uma recarga                               | `benefitId`, `rechargeId` |
| `benefits.recharges`                   | ler uma página do histórico de recargas          | `benefitId`               |
| `benefits.usage`                       | ler o "Onde gastei" de um benefício num mês      | `benefitId`               |

- **O que nunca vai para o registro:** o tipo e o nome do benefício, valores (recarga, saldo, uso) e email. `benefitId` e `rechargeId` são os únicos identificadores, e só nos códigos `benefits.*`; em qualquer outra rota o registrador os descarta (BR4.2, NFR7.30).
- **Resultados:** `ok`, `VALIDATION`, `NOT_FOUND`, `CONFLICT` e `unexpected` (com o `errorType`), como nas outras unidades.
- **Como ler `CONFLICT`:** ao cadastrar ou restaurar, a pessoa já tem um benefício ativo do mesmo tipo (`benefit.kindTaken`); numa recarga, o benefício está arquivado (`benefit.archived`) ou a chave de idempotência veio com outro conteúdo. Um "Pago com" recusado sai como `VALIDATION` em `transaction.record` ou `transaction.edit` (`benefit.notUsable` ou `paidWith.changeFirst`).
- **Filtro nos registros da Vercel:** `"route":"benefits.` acha todas as linhas de U7.

```sql
-- Taxa de unexpected e p95 das ações e leituras de U7, por dia, nos últimos 14 dias.
select day, route,
  count(*) filter (where outcome = 'unexpected') as unexpected,
  count(*) as pedidos,
  round(100.0 * count(*) filter (where outcome = 'unexpected') / count(*), 2) as taxa_pct,
  percentile_cont(0.95) within group (order by duration_ms) as p95_ms
from private.request_metric
where day >= (now() at time zone 'America/Sao_Paulo')::date - 14
  and route like 'benefits.%'
group by day, route order by day desc, route;
```

**Tamanho das tabelas dos benefícios (NFR7.33).** Entra na mesma conferência mensal do tamanho do banco, rodada pelo dono do banco, só em leitura. Cada pessoa tem no máximo um VR e um VA ativos, e uma recarga por mês de cada um; nenhuma tabela de U7 cresce sem uma ação da pessoa. A coluna `paid_with_benefit_id` dos gastos e das séries só ocupa espaço no índice parcial, nas linhas marcadas.

```sql
select relname as tabela,
  pg_size_pretty(pg_total_relation_size(c.oid)) as tamanho_com_indices,
  c.reltuples::bigint as linhas_estimadas
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'app'
  and relname in ('benefit', 'benefit_recharge', 'transaction_paid_with_benefit_idx',
                  'recurring_series_paid_with_benefit_idx');
```

As metas de U7 (o saldo e o "Onde gastei" em até 100 ms no servidor em 95% das vezes com 36 meses, as ações em até 300 ms, o lançamento pago com o benefício em até 300 ms e o histórico em páginas de 50, NFR1.65 a NFR1.68 e NFR1.72) são aplicadas no CI, nos testes de desempenho e de plano (`tests/integration/u7-benefits/performance.test.ts` e `plans.test.ts`). A tela VR/VA (R14) é medida no CI pelo teste ponta a ponta `e2e/u7-benefits/performance.spec.ts`, com 4G simulado (NFR1.69); o bloco "VR/VA" entra no painel medido pelo Lighthouse de homologação, porque a conta de teste semeada tem o "VR (referência)" (NFR1.70). Em operação, as consultas acima são rodadas à mão, sem alerta: `p95_ms` de `benefits.list` ou `benefits.usage` acima de 300 ms por dois dias seguidos, ou `unexpected` em qualquer quantidade, pedem investigação.

### Acesso, sessão e exclusão de conta (U7)

Rodada pelo dono do banco (editor SQL do Supabase ou CLI, como acima). Tudo sai como números e estados, sem identificador, email ou nome (NFR13.15, NFR13.16).

```sql
-- Exclusões concluídas por dia (últimos 14 dias) e p95 da exclusão pelas métricas.
select
  d.day,
  (select count(*)::int from app.account_deletion_log l
    where (l.deleted_at at time zone 'America/Sao_Paulo')::date = d.day) as exclusoes,
  (select percentile_cont(0.95) within group (order by m.duration_ms) from private.request_metric m
    where m.day = d.day and m.route = 'account.delete' and m.outcome = 'ok') as p95_exclusao_ms,
  (select count(*)::int from private.request_metric m
    where m.day = d.day and m.route = 'account.delete' and m.outcome = 'unexpected') as exclusoes_com_falha
from generate_series((now() at time zone 'America/Sao_Paulo')::date - 14,
                     (now() at time zone 'America/Sao_Paulo')::date, interval '1 day') as d(day)
order by d.day desc;

-- Última execução de cada tarefa da U7, quanto removeu e se deu certo.
select distinct on (job) job, ran_at, removed, pending, ok
from private.job_run_log
order by job, ran_at desc;

-- O mesmo pelo próprio pg_cron (uma tarefa que nem chegou a rodar aparece aqui).
select j.jobname, d.status, d.start_time
from cron.job j
left join lateral (
  select status, start_time from cron.job_run_details r
  where r.jobid = j.jobid order by start_time desc limit 1
) d on true
where j.jobname in ('revoke_idle_sessions', 'cleanup_unactivated_users',
                    'purge_deletion_log', 'purge_recovery_link_use');

-- Pessoas sem perfil há mais de 7 dias, esperando a limpeza diária.
select count(*)::int as sem_perfil_esperando
from auth.users u
where u.created_at < now() - interval '7 days'
  and not exists (select 1 from app.user_profile p where p.person_id = u.id);
```

- **Na Vercel (registros):** as falhas de `account.delete` aparecem com `"outcome":"unexpected"` e o `correlationId`; as entradas por Google, pedidos de recuperação, trocas de senha, "Sair", aceites (`policy.accept`) e desistências (`account.give_up`) aparecem com as rotas `auth.*`, `policy.accept` e `account.give_up`, sem email, nome, código ou link.
- **Atenção:** uma tarefa com `ok = false`, ou sem execução nas últimas 26 horas, ou `sem_perfil_esperando` crescendo dia após dia, pede investigação no mesmo dia. Exclusões com falha nunca apagam nada pela metade (a exclusão é tudo ou nada); a pessoa pode tentar de novo.

### Série diária do painel administrativo (intenção 261213)

A tarefa `record_daily_metrics` roda no banco pelo `pg_cron` todo dia às 06:00 UTC (03:00 de Brasília), antes de `cleanup_unactivated_users` (06:30 UTC), e grava em `private.daily_metric` uma linha por número do dia anterior de Brasília, só com o dia, o nome do número e a contagem (`admin.md`). Ela é idempotente: rodar de novo no mesmo dia não duplica nem muda a linha. Cada execução escreve uma linha em `private.job_run_log`, com `ok`; para esta tarefa, `removed` é o número de linhas gravadas (9 numa execução normal, 0 numa repetida) e `pending` é sempre 0. Ela termina em até 30 s com o volume de referência (NFR3).

```sql
-- Últimas execuções da tarefa diária.
select ran_at, ok, removed as linhas_gravadas
from private.job_run_log
where job = 'record_daily_metrics'
order by ran_at desc
limit 7;

-- Dias dos últimos 14 sem gravação (aparecem como "sem registro" no painel).
select d.day::date as dia_sem_gravacao
from generate_series((now() at time zone 'America/Sao_Paulo')::date - 14,
                     (now() at time zone 'America/Sao_Paulo')::date - 1, interval '1 day') as d(day)
where not exists (select 1 from private.daily_metric m where m.day = d.day::date)
order by 1;
```

- **No painel:** a seção "Saúde técnica" mostra a última execução de cada tarefa, esta incluída, e a "Série" mostra a data da última gravação.
- **Na Vercel (registros):** o painel aparece com a rota `admin.panel`; um `NOT_FOUND` é alguém que não é administrador abrindo `/admin`. Nenhuma linha leva identificador.
- **Atenção:** `ok = false`, ou nenhuma execução nas últimas 26 horas, pede investigação no mesmo dia: o dia perdido não é reconstruído depois (FR4.3).

## Metas internas (SLO)

| Indicador                                        | Meta             | Janela           |
| ------------------------------------------------ | ---------------- | ---------------- |
| Pedidos sem erro inesperado                      | 99%              | 30 dias corridos |
| Registros com resposta do servidor em até 700 ms | 95%              | 30 dias corridos |
| Conferências pós-publicação aprovadas            | 100% em produção | por publicação   |
| `/api/saude` respondendo `ok` (monitor externo)  | 99,5%            | 30 dias corridos |

Os alertas de produção avisam antes de cada meta ser rompida (seção "Alertas de produção"). Quando a taxa de erros dos 30 dias passar de 1%, a próxima entrega é de correção.
