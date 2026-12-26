# Painéis — Intenção 261206

**Entradas:** `observability-setup-questions.md` (Q1: A), `construction/<unidade>/infrastructure-design/monitoring-design.md` e `infrastructure-specification.md` de U1 a U7, e `docs/operacao/observabilidade.md`.

Não há painel próprio. As unidades decidiram no plano gratuito, e esta etapa manteve a decisão (`monitoring-design.md` de U7: "U7 não cria painel nem alerta externo novo"). Os painéis são os dos serviços, mais as consultas de `observabilidade.md`.

| Painel | Onde | O que olhar | Quando |
|---|---|---|---|
| Resumo do dia | O resumo da execução do `indicators.yml` (Actions) | Pedidos, erros inesperados e a taxa, registros e o p95 do dia anterior | Todo dia, mesmo sem alerta (o resumo sai também quando passa) |
| Vercel → Logs | Projeto `orcabeto` | As linhas JSON por `route` e `outcome`. Um `correlationId` liga a mensagem que a pessoa viu à linha do registro | Quando um alerta chega ou alguém reclama |
| Vercel → Usage | Projeto `orcabeto` | Uso das funções e da banda contra o plano gratuito | Uma vez por semana; acima de 70% pede investigação (NFR10.4) |
| Supabase → Reports e Database | Projeto de produção | Tamanho do banco (limite de 500 MB), conexões e consultas lentas | Uma vez por semana; o tamanho das tabelas das caixinhas e do VR/VA uma vez por mês (`monitoring-design.md` de U6 e U7) |
| Monitor externo | A conta do monitor | Disponibilidade dos últimos 30 dias (o SLO de 99,5%) | Uma vez por mês |
| Consultas por unidade | `observabilidade.md`, "Indicadores do dia" | p95 por tela de U1 a U7 e os indicadores de produto (organizadores, confirmações) | Quando o resumo do dia piorar |

## Indicadores das telas desta intenção

As consultas por unidade já estão em `observabilidade.md`, nas seções "intenção 261206, U1" a "U7". Esta etapa não acrescentou nenhuma. Os códigos de rota novos são `income_source.*`, `income_one_off.*`, `transaction.ownership`, `transaction.confirm`, `transaction.refuse`, `starting_wealth.set`, `dashboard.read`, `invoice.read`, `card.*`, `savings.*` e `benefits.*`.
