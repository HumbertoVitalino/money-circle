# Perguntas do desenho não funcional — U5 (cartões compartilhados, fatura, pagamento e repasse)

Os requisitos não funcionais de U5 já fixam as metas, as funções restritas, o gatilho do cartão, os testes e a stack. Ao conferir o banco para desenhar o desempenho, apareceu uma escolha que muda funções de U1 a U4 e o índice principal de `app.transaction`. Só ela é perguntada aqui; o resto do desenho segue os requisitos.

## Q1. [Desempenho e arquitetura] Como os leitores acham o mês em que um gasto conta

**Contexto.** Hoje todo leitor de mês usa a data do gasto (`occurred_on`). São eles:
- a soma da Divisão (`private.split_expense_total`);
- as somas da minha parte (`app.my_share_inputs`);
- a invalidação do saldo (`private.balance_on_transaction`);
- as leituras do mês do Ledger (`transaction-repository.ts`: totais, lista e categorias);
- o índice `transaction_organizer_list_idx`, por organizador e data.

Com U5, uma compra no cartão conta no mês da fatura (BR3.4), e todos esses leitores precisam usar `invoice_month` quando ele existe e a data quando não existe. As parcelas já caem num dia do mês da fatura, então só as compras à vista no cartão mudam de mês.

**Qual caminho seguir?**

A. **(Recomendado)** Uma coluna nova em `app.transaction`, `counting_month date not null`, com o primeiro dia do mês em que o gasto conta. Ela é gravada pelo gatilho do cartão (NFR2.34) em todo INSERT e UPDATE: o mês da fatura quando há, e o mês da data quando não há. A migração a preenche para as linhas que já existem. Um índice novo `(organizer_id, counting_month)` serve aos leitores, e os leitores trocam o filtro de `occurred_on` por `counting_month`. O cliente nunca grava a coluna (sem privilégio de INSERT nem de UPDATE nela). Uma regra só, num lugar só, e os planos continuam simples. Custo: os leitores de U1 a U4 mudam na mesma entrega, com os dublês em memória, e o índice por data fica para as listas que ordenam pela data.

B. Cada leitor usa a expressão `coalesce(invoice_month, to_char(occurred_on, 'YYYY-MM'))`, com um índice de expressão. Não cria coluna, mas repete a mesma regra em cada função SQL e no repositório, e uma esquecida conta a compra no mês errado.

C. Guardar só `invoice_month` e mudar `occurred_on` das compras à vista no cartão para um dia do mês da fatura, como já acontece nas parcelas. Os leitores não mudam, mas a data que a pessoa informou se perde e deixa de ser a da compra.

X. Other (please specify)

[Answer]: A
