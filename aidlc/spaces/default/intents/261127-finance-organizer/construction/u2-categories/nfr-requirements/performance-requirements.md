# Requisitos de Desempenho — U2 Categorias (`u2-categories`)

**Entradas:**
- Desenho funcional da U2: `functional-spec.md` (F1, F2–F5, F6) e `rules.md` (BR7.x) em `construction/u2-categories/functional-design/`.
- NFR1 e NFR2 de `inception/requirements-analysis/requirements.md` (`requirements`).
- `getCategoryUsage` e `orderForQuickRecord` em `inception/contract-design/contract-summary.md` (`contract-summary`).
- A stack que a U1 instalou, partindo de `codekb/money-circle/technology-stack.md` (`technology-stack`).

As metas da U1 (NFR1.1–NFR1.4) continuam valendo. A numeração segue a dela.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.5 | A ordem das categorias não atrasa o registro. | Contar o uso e ordenar leva até 300 ms no servidor, com 10.000 lançamentos da pessoa no organizador. Medido num teste de integração contra o Supabase local, que também confere no plano da consulta o uso de índice. | NFR1, BR7.2 |
| NFR1.6 | O registro rápido continua abrindo rápido. | Os chips já ordenados chegam com a página: do toque em (+) ao campo de valor com foco, até 300 ms no celular simulado, como em NFR1.2. | NFR1, F6 |
| NFR1.7 | Mudar uma categoria responde rápido. | Criar, renomear, arquivar e restaurar terminam no servidor em até 700 ms em 95% das vezes, pela métrica de duração (NFR13.7). | NFR1 |
| NFR2.2 | As categorias mais usadas mantêm o caminho mínimo. | Com uma categoria entre as 5 primeiras, o registro continua com três ações (valor, categoria e Registrar), conferido por teste ponta a ponta. Uma categoria fora das 5 custa um toque a mais, em "Mais". | NFR2, FR3.4 |
