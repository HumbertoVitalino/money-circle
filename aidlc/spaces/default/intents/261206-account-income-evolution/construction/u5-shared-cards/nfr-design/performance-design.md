# Desenho de desempenho — U5 (cartões compartilhados, fatura, pagamento e repasse)

**Entradas:**
- `performance-requirements.md` de U5 (NFR1.47 a NFR1.53) e `scalability-requirements.md` (NFR1.54 a NFR1.57);
- `security-design.md` de U5 (as funções e o gatilho);
- `functional-spec.md` de U5 (F1, F8, F10 a F12);
- a resposta Q1 de `nfr-design-questions.md` (coluna `counting_month`);
- `scripts/seed-dashboard-reference.mjs`, `scripts/lighthouse-dashboard.mjs` e `.github/workflows/deliver.yml` (a semente e o Lighthouse de U4).

## Orçamento

| Caminho | Meta (p95, servidor) | Onde o tempo vai |
|---|---|---|
| `app.card_invoice` | 500 ms (NFR1.47) | Até 300 compras do mês, por `transaction_card_month_idx`; a visibilidade por um `exists` em `membership (organizer_id, person_id)`; `private.month_split_core` uma vez por organizador compartilhado com compra Dividida (no máximo 3 no volume de referência); pagamentos e repasses pelo índice próprio. |
| `app.my_cards` | 300 ms com 5 cartões (NFR1.48) | Uma consulta com `lateral` por cartão, só somas de `amount_cents` do mês atual, pelo mesmo índice. |
| `canUseCard`, `getClosingDay` | 50 ms (NFR1.49) | Uma linha de `app.card` pela chave, sob a RLS. |
| Gatilho do cartão na escrita | dentro das metas de U1 a U3 (NFR1.49) | Uma leitura de `card` pela chave e uma de `card_share` pelo índice parcial. Só roda o cálculo quando o caso (c) se aplica. |
| Ações do Cards | 300 ms (NFR1.50) | Uma função por ação, cada uma com uma ou duas linhas lidas com `for update`. |

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| Q1, NFR1.51 | **Coluna `app.transaction.counting_month date not null`.** A migração a cria anulável, preenche `coalesce(invoice_month, mês de occurred_on)` em lotes de 10.000 linhas e depois aplica `set not null`. O gatilho a grava em todo INSERT e UPDATE (`security-design.md`, NFR2.34 e).<br>**Índices novos:**<br>- `transaction_counting_month_list_idx (organizer_id, counting_month, occurred_on desc, created_at desc, id desc)`, para os leitores de mês;<br>- `transaction_card_month_idx (card_id, invoice_month) where card_id is not null`;<br>- `installment_purchase_card_idx`, que já existe;<br>- `invoice_payment (card_id, invoice_month)` e `invoice_transfer (card_id, invoice_month, guest_person_id)`.<br>`transaction_organizer_list_idx` (por data) fica até uma entrega seguinte, porque o código anterior ainda filtra pela data (NFR10.10). | A regra do mês fica num lugar só, e os leitores usam o índice por igualdade de mês, em vez de um intervalo de datas. |
| Leitores de mês | Os leitores trocam o filtro `occurred_on >= início and occurred_on < fim` por `counting_month = mês`, ou por `counting_month between de and até`. São eles: `private.split_expense_total`, `app.my_share_inputs`, `private.balance_on_transaction` (o menor `counting_month` entre `old` e `new`), e em `src/ledger/infrastructure/transaction-repository.ts` os totais do mês, as categorias, a lista do mês e `listMyMonthExpenses`. A ordem dentro do mês continua pela data. | BR3.4: a compra conta no mês da fatura em todo lugar. |
| NFR1.47 | **Uma passada sobre as compras do mês.** Um CTE `materialized` lê as compras do cartão e do mês uma vez só, com organizador, tipo, "de quem é", confirmação e `counting_month`. Dele saem os itens visíveis, a soma do resto e os subtotais por organizador. `private.month_split_core` roda uma vez por organizador compartilhado com compra Dividida, e não por compra. Os nomes de organizador e de pessoa vêm por junção, só para os itens visíveis. | O custo fica no número de compras do mês e no de organizadores, não no histórico. |
| NFR1.48 | `app.my_cards` soma por cartão numa consulta só. `listMyCards` do Cards chama só essa função. Um teste de unidade com os dublês conta uma chamada por lista, qualquer que seja o número de cartões. | Uma chamada da fatura por cartão faria cinco passadas na tela R10. |
| NFR1.52 | **Semente de homologação.** `scripts/seed-dashboard-reference.mjs` ganha um passo idempotente que garante:<br>- o "Cartão (referência)" da conta fixa, com fechamento no dia 25;<br>- cerca de 50 compras à vista nesse cartão no mês da fatura atual, espalhadas pelos 3 organizadores de referência e pelo Pessoal dela, todas em dias até hoje.<br>As compras são gravadas com a sessão da conta, para que a RLS e os gatilhos valham. **Lighthouse:** `scripts/lighthouse-dashboard.mjs` passa a receber a URL alvo, e o passo de Lighthouse do `deliver.yml` roda também em `/cartoes/<id>/fatura`, com a mediana de 3 e o limite de 3.000 ms. No `verify`, o mesmo script mede a fatura do dono e a da convidada, contra o Supabase local com o volume de referência. | O mesmo padrão de NFR1.40 e nenhum segredo novo (NFR5.5). |
| NFR1.53 | R10 e o bloco "Cartões" do painel são Server Components com o seu próprio `Suspense`. A fatura (R12) primeiro manda o cabeçalho (cartão, mês, total e situação) e só depois a lista, num `Suspense` interno. É o mesmo cuidado de 313ca24 (o maior elemento da tela não espera um esqueleto). | O LCP é o bloco de total, que chega com a primeira parte da resposta. |
| Medição | Testes de desempenho em `tests/integration/u5-cards/performance.test.ts`, com a mesma ferramenta de U4: 10 aquecimentos, 100 medidas, p95, depois de `VACUUM ANALYZE`, e o volume de referência de Q1 semeado por `tests/integration/support/` uma vez por arquivo. O teste de plano roda `EXPLAIN (format json)` e procura `Seq Scan` em `transaction` e `installment_purchase`. | NFR1.47 a NFR1.51, NFR1.54 a NFR1.56. |
