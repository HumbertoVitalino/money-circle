# Desenho de monitoramento — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:** `observability-design.md` e `reliability-design.md` de U1, `docs/operacao/observabilidade.md` e o `deliver.yml`.

O monitoramento é o da primeira entrega: a linha estruturada por ação (`observe()` e `writeLog`), lida nos logs da Vercel, e as consultas de `docs/operacao/observabilidade.md`. U1 só acrescenta códigos.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Tempo das ações `income_source.*` | Linha estruturada (`durationMs`) | p95 até 300 ms no servidor (NFR1.3) | Salvar fonte é o caminho principal de U1 |
| Tempo de `split.view` | Linha estruturada | p95 até 400 ms (NFR1.1) | A Divisão agora lê as fontes |
| Resultado de `split.freeze` | Linha estruturada (`outcome`, `count`) | `outcome` diferente de `ok` é investigado | Um erro aqui desfaz uma saída |
| Uso das ações novas | Contagem por código | Sem limite; acompanhamento | Saber se as pessoas informam a renda |
| LCP de `/inicio` | Lighthouse da conferência de homologação | Até 3 s (NFR1) | Meta do produto, já conferida em toda publicação |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Conferência de homologação vermelha | Qualquer passo de "conferir" do `deliver.yml` falha, inclusive a passagem nova em Perfil > Rendimentos | Alta: bloqueia a promoção para `main` | Status `entrega-homologacao` no GitHub e email do GitHub para você |
| Migração falhou | Passo "Apply pending migrations" falha | Alta: a publicação não acontece | Mesmo caminho |

Não há alerta novo além desses dois, que já existem.

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| p95 do servidor das ações `income_source.*` | 300 ms | Por execução do teste de integração (100 medidas) |
| p95 do servidor de `split.view` | 400 ms | Idem |
| Congelamento com 10 membros e 36 meses | até 1 s a mais na saída | Idem |
| LCP de `/inicio` em homologação | 3 s, mediana de 3 | Cada publicação em homologação |

## Logs & Tracing

- **Códigos novos:** `income_source.create`, `income_source.change`, `income_source.end`, `income_source.delete` e `split.consent`; `income.save` sai. A lista de prefixos do registrador ganha `income_source` (NFR7.3).
- **Sem identificadores nem valores** nos registros (NFR7.4).
- **Sem rastreamento distribuído:** a correlação por pedido já existente basta, porque tudo roda numa função e numa transação.
- **Painel:** nenhum. A consulta do p95 da renda em `docs/operacao/observabilidade.md` passa a filtrar `route like 'income_source.%'`.
