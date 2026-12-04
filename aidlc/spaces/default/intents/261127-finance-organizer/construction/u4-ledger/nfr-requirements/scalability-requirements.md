# Requisitos de Escala — U4 Registro completo (`u4-ledger`)

**Entradas:** `functional-spec.md` e `rules.md` da U4, NFR10 de `requirements`, `contract-summary` e a stack que a U1 instalou, partindo de `technology-stack`.

| ID | Requisito | Critério | Origem |
|---|---|---|---|
| NFR10.9 | As consultas novas têm índice: ocorrência por série e mês (única), parcelas por compra, séries e compras por organizador, cartões por pessoa, totais por organizador e data. | O plano das consultas de totais e de garantir o mês usa índice num teste de integração com 10.000 lançamentos. | NFR10, NFR1.13, NFR1.15 |
| NFR10.10 | Uma chamada de garantir o mês grava, por série, os meses entre o último gravado e o pedido. São no máximo 25 para uma série que é aberta todo mês. Uma série parada grava todos os meses que faltam, sem teto fixo: o limite é a vida da série, nunca antes do início nem depois de 12 meses à frente (72 ocorrências para 5 anos parada, 132 para 10). | Testes com uma série parada há 60 meses e outra há 120 meses, abertas 12 meses à frente; nenhum mês fica sem ocorrência. | NFR10, BR15.6 |
