# Desenho de Escala — U6 Divisão proporcional à renda (`u6-income-split`)

**Entradas:** `scalability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U6; `functional-spec.md`; `contract-summary`.

## Índices (NFR10.14)

| Tabela | Índice |
|---|---|
| `monthly_income` | `(membership_id, month)` único; `(organizer_id, month)` |
| `income_sharing_settings` | chave `membership_id`; `(organizer_id)` |
| `split_snapshot` | `(organizer_id, month)` único |
| `split_snapshot_share` | `(snapshot_id, membership_id)` único |
| `transaction` | o índice da U1 por organizador e data atende a soma por `split_mode` |

O teste de plano usa 10 membros, 5 anos de rendas e 10.000 lançamentos, com `VACUUM ANALYZE` antes.

## Volume (NFR10.15)

O congelamento grava os meses fechados com uma inserção em lote em `split_snapshot` e outra em `split_snapshot_share`, a partir de uma consulta só; o teste conta as instruções com 10 membros e 24 meses.
