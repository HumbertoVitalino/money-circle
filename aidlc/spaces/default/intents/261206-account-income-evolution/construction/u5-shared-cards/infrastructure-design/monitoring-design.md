# Desenho de monitoramento — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:** `observability-design.md`, `performance-design.md`, `scalability-design.md` e `reliability-design.md` de U5 (`nfr-design/`); `observability-requirements.md` de U5 (NFR7.23 a NFR7.26); o monitoramento de U1 a U4; `docs/operacao/observabilidade.md`; o `deliver.yml`; `src/platform/log/logger.ts` e `src/platform/log/observe.ts`.

O monitoramento continua o mesmo de U1 a U4: uma linha JSON por ação nos registros da Vercel, a métrica de cada pedido gravada em `private.request_metric` depois da resposta (código, `outcome` e duração, 90 dias, sem dados pessoais), e as consultas de `docs/operacao/observabilidade.md`, rodadas à mão uma vez por dia. U5 acrescenta códigos de rota, campos e consultas. Não há painel, alerta nem rastreamento novo (NFR7.26).

O componente novo é o Cards. Como pede a regra da fase de operação, ele tem uma métrica de saúde (o p95 de `invoice.read` e das ações) e uma de erro (a taxa de `unexpected` nas rotas `card%`, `card_share.%` e `invoice%`), as duas em `private.request_metric`.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Duração de `invoice.read` | `private.request_metric` (`duration_ms`) e a linha da Vercel (`durationMs`) | Investigar com p95 do dia acima de 700 ms por dois dias seguidos (a meta do servidor é 500 ms para `app.card_invoice`, NFR1.47) | É a leitura mais cara de U5: cresce com as compras do mês e com os organizadores compartilhados com compra Dividida |
| Duração das ações do Cards (`card.*`, `card_share.*`, `invoice_payment.*`, `invoice_transfer.*`) | `private.request_metric` | Investigar com p95 do dia acima de 500 ms (meta de 300 ms em NFR1.50; o SLO das gravações é 700 ms) | Gravações de uma ou duas linhas; um p95 alto indica trava ou função lenta |
| Taxa de `unexpected` em `invoice%` | `private.request_metric` (`outcome`) | Qualquer ocorrência é investigada | NFR7.26: a fatura que não lê ou não grava é defeito, não engano da pessoa |
| Ocorrências de `invoice.sum_mismatch` | Linha da Vercel de nível `error` | Zero. Qualquer ocorrência é um defeito | NFR3.34, NFR7.24: uma fatura que não fecha nunca chega à tela |
| `CONFLICT` em `card_share.*` e `idempotency.mismatch` em `invoice_payment.record` e `invoice_transfer.record` | `private.request_metric` e a linha da Vercel | Acompanhar; investigar acima de 20 num dia | Esperados de vez em quando (convite já respondido, duas abas); muitos indicam botão que reenvia ou chave reaproveitada (NFR3.37, NFR3.38) |
| Pagamentos e repasses repetidos (`replayed: true`) | Linha da Vercel | Acompanhar | Uma repetição pela mesma chave não grava duas vezes; muitas indicam rede instável ou botão que não desabilita |
| `card_share.auto_end` por dia | Linha da Vercel (`endReason`) | Acompanhar | Mostra quantos compartilhamentos terminam sozinhos com a saída de um organizador (NFR2.35) |
| LCP da fatura em homologação | Lighthouse do `conferir` (mediana de 3) sobre `/cartoes/<id>/fatura` da conta de teste | Até 3.000 ms | NFR1.52: o mesmo critério do painel, com cerca de 50 compras em 4 organizadores |
| LCP da fatura do dono e da convidada no CI | Etapa de Lighthouse do `npm run verify` | Até 3.000 ms cada | NFR1.52, com o volume de referência local |
| Tempo da migração sobre o volume de referência | Teste de migração (NFR3.41), gravado no relatório do CI | Acompanhar; acima de 10 s, rever antes da promoção para `main` | É o tempo em que `app.transaction` fica travada na entrega |
| Tempo da fatura com 600 compras | Teste de NFR1.56, gravado no relatório do CI no formato de NFR1.42 | Acima de 1 s, a paginação entra antes das telas | `scalability-design.md` |
| Uso do plano gratuito | Painéis da Vercel e do Supabase | Acima de 70% de qualquer limite, como hoje | NFR1.57 |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Conferência de homologação vermelha | Qualquer passo do `conferir` falha, inclusive o LCP da fatura acima de 3.000 ms ou uma medida que não chegou à fatura | Alta: bloqueia a promoção para `main` | Status `entrega-homologacao` no GitHub e email do GitHub para você |
| Semente da conta de teste falhou | O `semear` falha, inclusive no passo do cartão | Alta: o `conferir` não roda e `entrega-homologacao` fica vermelha | Mesmo caminho |
| Migração falhou | O passo "Apply pending migrations" falha (por exemplo, o `set not null` encontra uma linha sem `counting_month`) | Alta: a publicação não acontece e o código anterior continua no ar | Mesmo caminho |
| CI vermelho | Qualquer etapa do `npm run verify` falha, inclusive os testes de desempenho e de migração de U5 | Alta: bloqueia o merge em `develop` | Verificação `ci` do pull request |

Os quatro já existem; U5 só acrescenta condições a eles. Não há canal de alerta novo: em operação, as consultas abaixo são rodadas à mão.

## SLIs / SLOs

Os SLIs do servidor são medidos por execução do teste de desempenho (`tests/integration/u5-cards/performance.test.ts`), com 10 aquecimentos, 100 medidas e `VACUUM ANALYZE` antes, sobre o volume de referência. Os de operação vêm de `private.request_metric`.

| SLI | SLO target | Measurement window |
|---|---|---|
| p95 do servidor de `app.card_invoice` (até 300 compras no mês) | 500 ms | Cada execução do `verify` |
| p95 de `app.card_invoice` com 36 meses de compras, contra 12 meses | no máximo p95 de 12 meses × 1,2 + 20 ms | Cada execução do `verify` (NFR1.54) |
| p95 do servidor de `app.my_cards` com 5 cartões | 300 ms | Cada execução do `verify` |
| p95 do servidor de `app.my_card_invites` | 50 ms, dentro dos 600 ms das Pendências (NFR1.37) | Cada execução do `verify` |
| p95 de `canUseCard` e `getClosingDay` | 50 ms cada | Cada execução do `verify` |
| p95 das ações do Cards | 300 ms | Cada execução do `verify` |
| Planos sem `Seq Scan` em `transaction`, `installment_purchase` e `card_share`, com 1.000 cartões de fundo | 100% das consultas medidas | Cada execução do `verify` (NFR1.51, NFR1.55) |
| LCP da fatura, mediana de 3 do Lighthouse mobile com 4G simulado | 3.000 ms | Cada entrega em `develop` e cada `verify` |
| Leituras da fatura (`invoice.read`) sem `unexpected` | 99% | 30 dias corridos (o SLO de "pedidos sem erro inesperado" de hoje) |
| Leituras da fatura com resposta do servidor em até 1.000 ms | 95% | 30 dias corridos; investigação a partir de 700 ms, antes de a meta romper |
| Ações do Cards com resposta do servidor em até 700 ms | 95% | 30 dias corridos (o SLO das gravações de hoje); investigação a partir de 500 ms |
| Ocorrências de `invoice.sum_mismatch` | Zero | Registros da Vercel, todo dia |

## Logs & Tracing

- **Códigos novos (NFR7.23):** `card.create`, `card.update`, `card.archive`, `card.restore`, `card_share.invite`, `card_share.answer`, `card_share.cancel`, `card_share.end`, `card_share.auto_end`, `invoice.read`, `invoice_payment.record`, `invoice_payment.delete`, `invoice_transfer.record` e `invoice_transfer.delete`. A expressão `ROUTE` de `logger.ts` ganha os prefixos `card_share`, `invoice`, `invoice_payment` e `invoice_transfer` (`card` já existe). `card.update` substitui `card.rename` da primeira entrega: as consultas e a tabela de códigos de `observabilidade.md` trocam o nome, e o histórico de 90 dias de `private.request_metric` guarda os dois.
- **Campos novos, só nos códigos de U5 (NFR7.22):** `cardId`, `month` (`AAAA-MM`), `accepted` (em `card_share.answer`), `replayed` (em `invoice_payment.record` e `invoice_transfer.record`) e `endReason` (em `card_share.end` e `card_share.auto_end`). Qualquer outro campo continua descartado pelo registrador. Nunca valores, nome de cartão, de pessoa ou de organizador, nem identificador de pessoa.
- **Resultados (NFR7.25):** os mesmos de hoje, `ok`, `VALIDATION`, `NOT_FOUND`, `CONFLICT` e `unexpected`, que são os nomes de NFR7.25 na grafia que o registrador já grava. As consultas usam essa grafia.
- **Fatura que não fecha (NFR7.24):** a leitura sai como `invoice.read` com `unexpected`, e o defeito aparece numa linha de nível `error` com o texto `invoice.sum_mismatch`, o `cardId` e o mês, com o mesmo identificador de correlação. O registrador de hoje não tem o campo `code` que `observability-design.md` cita; o padrão de U4 é uma linha própria com a rota do defeito (`balance.sum_mismatch`). A busca por texto `invoice.sum_mismatch` nos registros da Vercel acha o defeito nas duas formas; a geração de código escolhe uma e `observabilidade.md` descreve a que ficar.
- **Sem rastreamento distribuído:** o `correlationId` liga as linhas de um mesmo pedido, como hoje.
- **Retenção:** a dos registros da Vercel no plano gratuito e os 90 dias de `private.request_metric`, sem mudança.
- **Painel:** nenhum. `docs/operacao/observabilidade.md` ganha a seção "Cartões, fatura, pagamento e repasse (intenção 261206, U5)", com a tabela de códigos e campos, o modo de ler `CONFLICT`, `idempotency.mismatch` e `replayed`, e as consultas abaixo.

### Consultas de `observabilidade.md`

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

Nos registros da Vercel (Logs): `invoice.sum_mismatch` (busca por texto) para os defeitos de soma, e `"route":"card_share.auto_end"` para os fins automáticos.

### Conferência dos compartilhamentos depois de uma volta atrás

Rodada pelo dono do banco, só em leitura, depois de publicar U5 de novo (ver `cicd-pipeline.md`, "Volta atrás"): conta os `card_share` `invited` ou `active` cujas duas pessoas já não dividem um organizador compartilhado ativo. Fora de uma volta atrás, o resultado é sempre zero, porque o fim automático roda na transação da saída.
