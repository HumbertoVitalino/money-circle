# Requisitos de Observabilidade — U2 Categorias (`u2-categories`)

**Entradas:** `functional-spec.md` e `rules.md` da U2, NFR11 e NFR13 de `requirements`, o `Result` em `contract-summary` e a stack que a U1 instalou, partindo de `technology-stack`.

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR13.7 | As ações novas (criar, renomear, arquivar, restaurar e ordenar) gravam o mesmo registro estruturado e a mesma métrica de duração e resultado da U1, sem nome de categoria. A falha da contagem de uso que cai na ordem padrão também é registrada. | Teste de unidade do registrador e conferência de que a métrica traz cada ação nova. | NFR13, BR7.4 |

Não há alerta nem painel novo: os indicadores da U1 já cobrem as ações novas.
