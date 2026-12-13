# Detecção de Anomalias — Intenção 261206

**Entradas:** `observability-setup-questions.md` (Q1: A), `alarms.md`, `construction/<unidade>/infrastructure-design/monitoring-design.md` de U1 a U7 e `docs/operacao/observabilidade.md`.

Não há detecção estatística de anomalias. Com o volume de um produto em validação, ela só faria barulho. No lugar dela há limites fixos, com mínimos de amostra (`alarms.md`), e defeitos que nunca deveriam acontecer, cada um tratado como anomalia na primeira vez.

## Defeitos que nunca são esperados

Qualquer ocorrência pede investigação. A busca está em `log-queries.md`.

| Sinal | Unidade | O que indica |
|---|---|---|
| `balance.sum_mismatch` ou `balance.overflow` | U4 | As somas do mês não fecharam, ou passaram do inteiro seguro |
| `invoice.sum_mismatch` | U5 | A fatura não fecha com as compras |
| `outcome: "unexpected"` em `benefits.*`, `savings.*`, `income_source.*` ou `transaction.*` | U1 a U7 | Uma falha que o código não previu |
| Conferência dos compartilhamentos de cartão diferente de zero | U5 | Um compartilhamento ficou ativo sem organizador compartilhado (`volta-atras.md`) |
| `month.ensure` com `"level":"warn"` | U4 | Uma série recorrente ficou parada por muito tempo |

## Tendências acompanhadas sem limite

| Sinal | Por que importa |
|---|---|
| `CONFLICT` em `transaction.confirm` ou `refuse` | É esperado de vez em quando. Mais de 20 num dia indica tela desatualizada |
| `benefit.notUsable` ao lançar | Muitas recusas indicam que a tela não explica bem a trava do VR/VA |
| `balance.summary_save_failed` todo dia | O resumo guardado deixou de ser gravado e o painel fica mais lento |
| Organizadores ativos (métrica de sucesso) | A adoção do produto (NFR13.14) |
