# Requisitos de Desempenho — U3 Organizadores compartilhados (`u3-organizers`)

**Entradas:**
- Desenho funcional da U3: `functional-spec.md` (F1–F10) e `rules.md` (BR9.x–BR13.x) em `construction/u3-organizers/functional-design/`.
- NFR1 e NFR2 de `requirements`.
- `OrganizersPortV1` e os eventos em `contract-summary`.
- A stack que a U1 instalou, partindo de `technology-stack`.

As metas da U1 e da U2 continuam valendo. A numeração segue a delas.

| ID | Requisito | Meta e medição | Origem |
|---|---|---|---|
| NFR1.8 | O seletor abre rápido. | A lista de organizadores da pessoa sai em até 300 ms no servidor com 20 organizadores, medida num teste de integração. | NFR1, BR9.2 |
| NFR1.9 | Trocar de organizador é rápido. | Do toque no organizador à tela do novo organizador, até 1 s no teste ponta a ponta com 4G simulado, na mediana de 5 execuções. | NFR1, BR9.3 |
| NFR1.10 | As ações de organizadores, membros e convites respondem rápido. | Até 700 ms em 95% das vezes no servidor, pela métrica de duração, sem contar o envio do email, que fica fora da transação. | NFR1 |
| NFR1.11 | Apagar um organizador grande cabe no tempo do servidor. | Com 5.000 lançamentos e 10 membros, apagar termina em até 5 s no servidor, medido num teste de integração. O limite de execução da função na Vercel é conferido no B1 e precisa ser maior. | NFR1, BR12.1, pergunta em aberto do contrato |
| NFR2.3 | O caminho mínimo vale também nos compartilhados. | No organizador atual compartilhado, registrar continua com três ações, e o lançamento vai para ele, conferido por teste ponta a ponta. | NFR2, AC4.4.2 |
