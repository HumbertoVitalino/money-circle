# Desenho de escala — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- `scalability-requirements.md` de U5 (NFR1.54 a NFR1.57);
- `performance-design.md` de U5 (índices e `counting_month`);
- os planos gratuitos da Vercel e do Supabase (restrições de `requirements`).

U5 segue o desenho de U4: calcular na leitura, sem estado guardado além dos registros que a pessoa lança. A fatura cresce com as compras de um mês, e os cartões de outras pessoas ficam fora de cada consulta pelo índice.

| ID | Solução | Por quê |
|---|---|---|
| NFR1.54 | `app.card_invoice` lê pelo índice parcial `transaction_card_month_idx (card_id, invoice_month)`, então só as linhas daquele cartão e mês entram no plano. O teste mede o mesmo mês com 12 e com 36 meses de compras, com o critério de p95 × 1,2 + 20 ms. | O custo não depende do histórico. |
| NFR1.55 | Os 1.000 cartões de fundo ficam em outras chaves do índice. `app.my_cards` filtra primeiro por `person_id` (`card_person_idx`) e pelos `card_share` da pessoa (`card_share_guest_idx`), antes de somar. `app.my_card_invites` usa o mesmo índice, com `status = 'invited'`. | Os cartões de outras pessoas não entram em nenhum plano. |
| NFR1.56 | A fatura devolve todas as compras visíveis do mês. O teste de 600 compras grava o tempo no relatório do CI com o mesmo formato de NFR1.42 (U4). Se passar de 1 s, a paginação entra antes das telas, com um cursor por `(occurred_on desc, id desc)` e a soma das não listadas na resposta. Até lá, não há paginação. | A invariante do contrato 13 vale sem corte. |
| NFR1.57 | Nenhum serviço, fila, tarefa agendada, cache ou banco novo. As tabelas novas são pequenas: um `card_share` por convite, e alguns pagamentos e repasses por cartão e mês. A coluna `counting_month` acrescenta 4 bytes por gasto e um índice do tamanho do índice por data de hoje. | Cabe no plano gratuito do Supabase. |
