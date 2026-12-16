# Desenho de monitoramento — U3 ("de quem é" e confirmação)

**Entradas:** `observability-design.md` e `reliability-design.md` de U3, o monitoramento de U1 e U2, `docs/operacao/observabilidade.md` e o `deliver.yml`.

O monitoramento continua o mesmo de U1 e U2: uma linha estruturada por ação, lida nos logs da Vercel, e as consultas de `docs/operacao/observabilidade.md`. U3 só acrescenta códigos.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Tempo de `transaction.record`, `transaction.edit` e `transaction.ownership` | Linha estruturada (`durationMs`) | p95 até 300 ms no servidor (NFR1.20) | Toda gravação de gasto passa pelo gatilho novo |
| Tempo de `transaction.confirm` e `transaction.refuse` | Linha estruturada | p95 até 300 ms (NFR1.21) | A resposta ao grupo |
| Resultado das ações de gasto | Linha estruturada (`outcome`) | Qualquer `unexpected` é investigado; `conflict` acompanhado | `unexpected` indica defeito; `conflict` alto em `transaction.confirm` indica gastos editados durante a resposta |
| Tempo de `split.view` | Linha estruturada | p95 até 400 ms (NFR1.26) | A Divisão troca o filtro para `ownership` |
| Uso das ações novas | Contagem por código | Sem limite; acompanhamento | Saber se as pessoas usam "Só de" e respondem as confirmações |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Conferência de homologação vermelha | Qualquer passo de "conferir" do `deliver.yml` falha, inclusive o registro de R$ 50,00 no Pessoal, que passa pelo caminho curto do gatilho | Alta: bloqueia a promoção para `main` | Status `entrega-homologacao` no GitHub e email do GitHub para você |
| Migração falhou | Passo "Apply pending migrations" falha | Alta: a publicação não acontece | Mesmo caminho |

Os dois alertas já existem. Não há alerta novo.

## SLIs / SLOs

Todos os SLIs são medidos por execução do teste de integração, com 100 medidas.

| SLI | SLO target |
|---|---|
| p95 do servidor de `listMonthExpenses` com as marcas | 300 ms |
| p95 do servidor de registrar, editar e mudar de quem é | 300 ms |
| p95 do servidor de `answer_expense_confirmation` (avulso, compra de 24, série de 36) | 300 ms |
| p95 do servidor de cada lista de pendências | 300 ms |
| p95 do servidor de `getMyShareInputs` de 12 meses | 400 ms |
| Reação do Ledger à saída | até 300 ms a mais na saída |

## Logs & Tracing

- **Códigos:**
  - `transaction.ownership` entra no lugar de `transaction.split_mode`;
  - entram `transaction.confirm` e `transaction.refuse`;
  - a consulta da operação aceita os dois primeiros enquanto o código anterior puder voltar (NFR7.13).
- **Resultados:** `ok`, `validation`, `not_found`, `conflict` (também para 40P01) e `unexpected` (NFR7.14).
- **O que os registros não levam:** valores, descrições, nomes ou identificadores (NFR7.12). A saída não ganha linha própria (NFR7.16).
- **Sem rastreamento distribuído:** a correlação por pedido basta.
- **Painel:** nenhum. `docs/operacao/observabilidade.md` ganha os três códigos e a consulta `route like 'transaction.%'` por `outcome` (NFR7.15).
