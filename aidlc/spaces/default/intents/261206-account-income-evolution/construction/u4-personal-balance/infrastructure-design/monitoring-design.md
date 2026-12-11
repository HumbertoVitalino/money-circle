# Desenho de monitoramento — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:** `observability-design.md`, `performance-design.md` e `reliability-design.md` de U4; o monitoramento de U1 a U3; `docs/operacao/observabilidade.md`; o `deliver.yml`; `src/platform/log/logger.ts` e `observe.ts`.

O monitoramento continua o mesmo de U1 a U3: uma linha estruturada por ação, lida nos logs da Vercel, a métrica de duração gravada por `private.record_metric` depois da resposta, e as consultas de `docs/operacao/observabilidade.md`. U4 acrescenta códigos, os campos `block`, `month`, `organizerIds` e `created`, e as consultas do painel. Não há painel nem alerta novos (NFR7.21).

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Tempo de `dashboard.read` por `block` | Linha estruturada (`durationMs`) e `private.record_metric` | Saldo: p95 até 1 s no servidor (NFR1.32); organizadores e categorias: até 500 ms (NFR1.36); lista do mês: até 500 ms; Pendências: até 600 ms (NFR1.37) | O bloco do saldo é o mais caro e cresce com os meses; é o primeiro sinal para o resumo guardado do ADR-012 |
| Resultado de `dashboard.read` por `block` | Linha estruturada (`outcome`) | Qualquer `unexpected` é investigado; `NOT_FOUND` no bloco do saldo é normal (pessoa sem patrimônio) | Um bloco que falha sozinho não aparece em nenhum outro lugar |
| `balance.sum_mismatch` e `balance.overflow` | Linha estruturada de nível `error` | Zero. Qualquer ocorrência é um defeito | Uma conta que não fecha nunca pode chegar à tela (NFR3.26, NFR7.19) |
| Tempo e resultado de `starting_wealth.set` e `welcome.defer` | Linha estruturada | p95 até 300 ms, como as gravações de U1 a U3; `VALIDATION` acompanhado | Gravações simples; `VALIDATION` alto indica o campo de valor confuso na tela |
| Primeira gravação × mudança do patrimônio | Campo `created` de `starting_wealth.set` | Sem limite; acompanhamento | Saber quantas pessoas informam o patrimônio nas boas-vindas e quantas o mudam depois |
| LCP do painel em homologação | Lighthouse do `conferir` (mediana de 3) | Até 3.000 ms (NFR1.40) | O critério do ADR-012 visto pela pessoa, com 36 meses e 3 organizadores |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Conferência de homologação vermelha | Qualquer passo de `conferir` falha: o ponta a ponta com a conta de teste ou o LCP do painel acima de 3 s | Alta: bloqueia a promoção para `main` | Status `entrega-homologacao` no GitHub e email do GitHub para você |
| Semente da conta de teste falhou | O trabalho `semear` falha | Alta: o `conferir` não roda, e `entrega-homologacao` fica vermelha | Mesmo caminho |
| Migração falhou | Passo "Apply pending migrations" falha | Alta: a publicação não acontece | Mesmo caminho |

O primeiro e o terceiro já existem. O segundo é o mesmo status, com um trabalho a mais antes dele. Não há canal de alerta novo.

## SLIs / SLOs

Os SLIs de servidor são medidos por execução do teste de integração (`tests/integration/u4-balance/performance.test.ts`), com 10 aquecimentos e 100 medidas.

| SLI | SLO target | Measurement window |
|---|---|---|
| p95 do servidor de `getMonthBalance` com 36 meses | 1 s | Cada execução do `verify` |
| p95 do servidor de `getMonthBalance` com 60 meses | 2 s (aviso acima de 1 s) | Cada execução do `verify` |
| p95 do servidor de `getMyShareInputs` com 36 meses (e com 12) | 400 ms (250 ms) | Cada execução do `verify` |
| p95 do servidor de `getMyShares` com 36 meses | 500 ms | Cada execução do `verify` |
| p95 do servidor de `getMonthlyIncomeTotals` e de `getStartingWealth` | 200 ms e 50 ms | Cada execução do `verify` |
| p95 do servidor de `getMyMonthBreakdown` e `getMyMonthExpenses` | 500 ms cada | Cada execução do `verify` |
| p95 do servidor das Pendências | 600 ms | Cada execução do `verify` |
| p95 do servidor de `getMonthExpenseTotals` e `getMyOrganizerShare` | 300 ms cada | Cada execução do `verify` |
| LCP do painel, mediana de 3 do Lighthouse mobile com 4G simulado | 3.000 ms | Cada entrega em `develop` (homologação) e cada `verify` (volume de referência completo) |
| Ocorrências de `balance.sum_mismatch` e `balance.overflow` em homologação | Zero | Logs da Vercel, consulta de `docs/operacao/observabilidade.md` |

## Logs & Tracing

- **Códigos novos:** `starting_wealth.set`, `welcome.defer`, `dashboard.read` (um por bloco, com `block`), `balance.sum_mismatch` e `balance.overflow`. A expressão `ROUTE` de `logger.ts` ganha os quatro prefixos.
- **Resultados:** `ok`, `VALIDATION`, `NOT_FOUND` e `unexpected`, os mesmos de U1 a U3.
- **O que os registros não levam:** valores, nomes, descrições, categorias ou emails. Levam só o mês (`YYYY-MM`) e os identificadores dos organizadores, nas linhas de conta que não fecha (NFR7.17, NFR7.19).
- **Sem rastreamento distribuído:** o `correlationId` liga as linhas dos blocos de um mesmo pedido do painel.
- **Retenção:** a dos logs da Vercel no plano gratuito, sem mudança; a métrica fica em `private.record_metric`, como hoje.
- **Painel:** nenhum. `docs/operacao/observabilidade.md` ganha:
  - os códigos novos na tabela de códigos;
  - a consulta `route like 'dashboard.%'` agrupada por `block` e `outcome`, com a taxa de `unexpected` por bloco;
  - a consulta de `balance.sum_mismatch` e `balance.overflow`;
  - a consulta do p95 de `dashboard.read` por dia em `private.record_metric`.
