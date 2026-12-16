# SLOs — Intenção 261206

**Entradas:** `observability-setup-questions.md` (Q1: A), `construction/<unidade>/infrastructure-design/monitoring-design.md` e `nfr-design/performance-design.md` de U1 a U7, e `docs/operacao/observabilidade.md` ("Metas internas (SLO)").

## SLOs do produto (já existiam; continuam)

| SLI | SLO | Janela | Alerta antes de romper |
|---|---|---|---|
| Pedidos sem erro inesperado | 99% | 30 dias corridos | Mais de 0,5% num dia (`alarms.md`) |
| Registros com resposta do servidor em até 700 ms | 95% | 30 dias corridos | p95 acima de 600 ms num dia (`alarms.md`) |
| Disponibilidade de `/api/saude` | 99,5% | 30 dias corridos | 2 falhas seguidas, cerca de 10 min (`alarms.md`) |
| Conferências pós-publicação aprovadas | 100% em produção | Por publicação | `entrega-producao` |

O SLO de disponibilidade é novo: o monitor externo passa a medi-lo. 99,5% em 30 dias aceita cerca de 3 horas e 36 minutos fora do ar no mês, o que cabe no plano gratuito da Vercel e do Supabase. Fica registrado em `observabilidade.md`.

## Metas por tela desta intenção (medidas no CI e em homologação)

Estas metas são aplicadas como testes, a cada pull request e a cada entrega. Em operação, elas são conferidas pelas consultas de `observabilidade.md`, sem alerta próprio. Uma piora geral aparece no p95 do registro e na taxa de erros.

| Unidade | Meta | Onde é aplicada |
|---|---|---|
| U1 | Fontes de renda em até 300 ms (p95) | `tests/integration/u1-income/performance.test.ts` |
| U2 | Entradas do mês e avulsas em até 300 ms (p95) | `tests/integration/u2-income/performance.test.ts` |
| U3 | Registrar, confirmar e recusar em até 300 ms; somas de 12 meses em até 400 ms | `tests/integration/u3-ownership/performance.test.ts` |
| U4 | Saldo do mês em até 1 s; painel com LCP até 3.000 ms | Testes de desempenho e Lighthouse do `verify` e do `conferir` |
| U5 | Fatura em até 1 s; LCP da fatura até 3.000 ms | Os mesmos |
| U6 | Somas em até 100 ms; ações em até 300 ms; tela utilizável em até 3 s com 4G | `tests/integration/u6-savings/performance.test.ts`, `e2e/u6-savings/performance.spec.ts` |
| U7 | Saldo e "Onde gastei" em até 100 ms; ações em até 300 ms; tela utilizável em até 3 s com 4G | `tests/integration/u7-benefits/performance.test.ts`, `e2e/u7-benefits/performance.spec.ts` |

## Orçamento de erro

O projeto é solo, então não há congelamento formal de funcionalidades. Quando a taxa de erros dos últimos 30 dias passar de 1%, a próxima entrega é de correção, antes de qualquer funcionalidade nova. Esse é o combinado; você é quem decide.
