# Requisitos de Observabilidade — U4 Registro completo (`u4-ledger`)

**Entradas:** `functional-spec.md` e `rules.md` da U4, NFR11 e NFR13 de `requirements`, o `Result` em `contract-summary` e a stack que a U1 instalou, partindo de `technology-stack`.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR13.11 | As ações novas gravam o registro estruturado e a métrica de duração e resultado da U1, com estes códigos: `transaction.record`, `transaction.undo`, `transaction.edit`, `transaction.delete`, `series.edit`, `series.end`, `installment.edit`, `installment.delete`, `card.create`, `card.rename`, `card.archive`, `card.restore` e `month.ensure`. Nenhum registro ou rótulo de métrica leva nome de cartão, descrição, valor ou identificador de lançamento, série, compra, cartão ou organizador. | Teste do registrador com esses dados no erro e conferência de que a métrica só tem os códigos acima. | NFR13 |

Não há alerta nem painel novo.
