# Requisitos de escala — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- o desenho funcional de U5: `rules.md` (BR2.2, BR4.1, BR6.4) e `functional-spec.md` (F1, F10);
- NFR1 de `requirements` e os planos gratuitos da Vercel e do Supabase (restrições);
- a resposta Q1 de `nfr-requirements-questions.md`;
- os requisitos de escala de U1 a U4, que continuam valendo.

A fatura é calculada na leitura, como o saldo de U4. O custo dela cresce com as compras de um mês de um cartão, não com o histórico. O que cresce com o produto é o número de cartões de outras pessoas.

| ID | Requisito | Meta e verificação | Origem |
|---|---|---|---|
| NFR1.54 | O custo da fatura depende de um mês, não do histórico. | `app.card_invoice` lê só as compras do cartão com aquele `invoice_month`, pelo índice de NFR1.51. Um teste de integração mede a fatura do mesmo mês com 12 e com 36 meses de compras no cartão, nas mesmas 100 medidas de cada lado, depois de `VACUUM ANALYZE`. O p95 de 36 meses fica em até o p95 de 12 meses × 1,2 + 20 ms. A folga fixa de 20 ms absorve o ruído das medidas curtas. | ADR-012, F10, NFR1.51 |
| NFR1.55 | Os cartões de outras pessoas não pesam. | Com os 1.000 cartões de fundo do volume de referência, a fatura, a lista de cartões e o registro rápido ficam dentro de NFR1.47 a NFR1.50. | Q1, NFR1.51 |
| NFR1.56 | A fatura traz todas as compras visíveis do mês, sem corte, e há um sinal para quando isso ficar caro. | Sem corte na lista, a invariante do contrato 13 (total = visíveis + soma do resto) vale sempre (NFR3.34). O volume de referência (300 compras por mês) é o caso medido em NFR1.47. O mesmo teste roda também com 600 compras numa fatura e registra o tempo no relatório do CI. Se essa medida passar de 1 s, a paginação da lista entra antes das telas, com a soma das compras não listadas na resposta. | F10, BR4.1, contrato 13 |
| NFR1.57 | Sem custo de infraestrutura novo. | Nenhum serviço, fila, tarefa agendada, cache ou banco novo. As três tabelas novas crescem com convites, pagamentos e repasses, algumas linhas por cartão e mês, o que é pouco perto do limite do plano gratuito do Supabase. | restrições de requirements |
