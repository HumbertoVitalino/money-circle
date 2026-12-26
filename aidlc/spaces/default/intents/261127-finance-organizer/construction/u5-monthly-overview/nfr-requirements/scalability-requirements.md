# Requisitos de Escala — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:** `functional-spec.md` e `rules.md` da U5, NFR10 de `requirements`, `LedgerPortV1` em `contract-summary` e a stack da U1 (`technology-stack`).

| ID | Requisito | Critério de passa ou falha | Origem |
|---|---|---|---|
| NFR10.11 | Os totais, as categorias e os 6 meses vêm de consultas agregadas do Ledger, nunca de somar lançamentos na aplicação. | Revisão do código e o teste de plano da U4 continuam passando com 10.000 lançamentos. | NFR10, BR19.1, BR19.3, BR19.5 |
| NFR10.12 | A exportação lê em janelas abaixo do limite de 120 meses da porta do Ledger e não carrega mais de uma janela de linhas de cada vez antes de escrever. | Teste de integração com 10 anos de história (3 janelas) e 10.000 lançamentos. | NFR10, BR19.8 |
| NFR10.13 | O saldo de 20 organizadores no seletor não faz uma ida ao banco por organizador sem limite. | Teste de integração conta as consultas com 20 organizadores. | NFR10, BR19.7 |
