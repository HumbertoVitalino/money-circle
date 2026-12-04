# Desenho de Escala — U5 Resumo do mês e exportação (`u5-monthly-overview`)

**Entradas:** `scalability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` e `tech-stack-decisions.md` da U5; `functional-spec.md`; `contract-summary`.

| Requisito | Desenho |
|---|---|
| NFR10.11 (agregados) | A U5 só chama as portas agregadas do Ledger; nenhuma lista de lançamentos é somada na aplicação. O teste de plano da U4 continua valendo |
| NFR10.12 (janelas) | Janelas de 60 meses, do mês de `getTransactionMonthRange.first` até `last`, abaixo do limite de 120 meses da porta. Cada janela é lida, convertida em linhas de texto e descartada antes da próxima; só o texto acumula |
| NFR10.13 (seletor) | Uma consulta agrupada para os totais de todos os organizadores, mais um `ensureMonth` barato por organizador. Com 20 organizadores, cerca de 21 consultas, todas pelo índice; o teste conta as consultas |

**Volume de teste:** 10.000 lançamentos em 3 organizadores, com 10 anos de história (3 janelas), e 20 organizadores para o seletor.
