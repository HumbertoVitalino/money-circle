# Desenho de Escala — U4 Registro completo (`u4-ledger`)

**Entradas:** `scalability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U4; `functional-spec.md`; `contract-summary`.

## Índices (NFR10.9)

| Tabela | Índice |
|---|---|
| `transaction` | `(recurring_series_id, occurrence_month)` único; `(installment_purchase_id, installment_number)` único; o de organizador e data da U1 |
| `recurring_series` | `(organizer_id, last_materialized_month)`; `(author_membership_id, idempotency_key)` único |
| `installment_purchase` | `(organizer_id)`; `(author_membership_id, idempotency_key)` único; `(card_id)` |
| `card` | `(person_id)` |

O teste de plano usa 10.000 lançamentos e `VACUUM ANALYZE` antes, nas consultas de totais e de garantir o mês.

## Volume (NFR10.10)

Garantir o mês grava, numa instrução, os meses que faltam de cada série. Os testes usam uma série parada há 60 meses (72 ocorrências), outra há 120 meses (132) e 30 séries paradas há 5 anos no mesmo organizador.
