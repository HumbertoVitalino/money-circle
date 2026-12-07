# Desenho de monitoramento — U2 (ajuste do mês e entrada avulsa)

**Entradas:** `observability-design.md` e `reliability-design.md` de U2, o monitoramento de U1, `docs/operacao/observabilidade.md` e o `deliver.yml`.

O monitoramento continua o de U1: a linha estruturada por ação, lida nos logs da Vercel, e as consultas de `docs/operacao/observabilidade.md`. U2 só acrescenta códigos.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Tempo de `income_source.adjust` e `income_source.clear_adjustment` | Linha estruturada (`durationMs`) | p95 até 300 ms no servidor (NFR1.11) | Salvar R4 é o caminho principal de U2 |
| Tempo de `income_one_off.add` e `income_one_off.remove` | Linha estruturada | p95 até 300 ms (NFR1.11) | Lançar avulsa |
| Resultado das quatro ações | Linha estruturada (`outcome`) | Taxa de `outcome` diferente de `ok` e de `validation` investigada | Um erro inesperado aqui é defeito, não engano da pessoa |
| Tempo de `split.view` | Linha estruturada | p95 até 400 ms (NFR1.13) | A Divisão agora lê os ajustes |
| Uso das ações novas | Contagem por código | Sem limite; acompanhamento | Saber se as pessoas ajustam meses e lançam avulsas |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Conferência de homologação vermelha | Qualquer passo de "conferir" do `deliver.yml` falha, inclusive a seção "Entradas do mês" | Alta: bloqueia a promoção para `main` | Status `entrega-homologacao` no GitHub e email do GitHub para você |
| Migração falhou | Passo "Apply pending migrations" falha | Alta: a publicação não acontece | Mesmo caminho |

Os dois alertas já existem. Não há alerta novo.

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| p95 do servidor ao abrir R4 (`getMonthIncome` e `my_month_split_targets`) | 300 ms | Por execução do teste de integração (100 medidas) |
| p95 do servidor das quatro ações de U2 | 300 ms | Idem |
| p95 do servidor de `getMonthlyIncomeTotals` de 12 meses | 300 ms | Idem |
| p95 do servidor de `split.view` com ajustes | 400 ms | Idem |
| Congelamento com ajustes | até 1 s a mais na saída | Idem |

## Logs & Tracing

- **Códigos novos:** `income_source.adjust` e `income_source.clear_adjustment` (prefixo que já existe), e `income_one_off.add` e `income_one_off.remove`. A lista de prefixos do registrador ganha `income_one_off` (NFR7.9).
- **Sem valores, descrições, meses ou identificadores** nos registros (NFR7.10).
- **Sem rastreamento distribuído:** a correlação por pedido basta.
- **Painel:** nenhum. `docs/operacao/observabilidade.md` ganha os quatro códigos, e a consulta do p95 da renda continua filtrando `route like 'income_source.%'`. Uma consulta nova filtra `route like 'income_one_off.%'`.
