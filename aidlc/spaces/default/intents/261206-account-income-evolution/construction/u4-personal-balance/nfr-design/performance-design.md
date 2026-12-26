# Desenho de desempenho — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- `performance-requirements.md` de U4 (NFR1.32 a NFR1.40 e NFR1.46), com o volume de referência de Q1;
- `scalability-requirements.md` de U4 (NFR1.41 a NFR1.45) e `tech-stack-decisions.md` de U4;
- `functional-spec.md` de U4 (F4, F5, F6 e "Desempenho") e `rules.md` (BR3.6, BR4.5, BR5.2 a BR5.4, BR6.6);
- contratos 1, 2, 3, 4 e 5 de `contract-summary`;
- `security-design.md` desta etapa (as funções restritas);
- o pool de hoje (`src/platform/db/client.ts`): uma conexão por instância de função (`max: 1`), sem pipeline (`max_pipeline: 1`), pelo pooler em modo de transação;
- os índices de hoje: `transaction_organizer_list_idx (organizer_id, occurred_on desc, created_at desc, id desc)`, `membership_person_status_idx (person_id, status)` e os índices parciais de pendentes e recusados de U3.

Nada de cache entre pedidos e nada de trabalho assíncrono (NFR9.1, NFR1.45). O que sustenta as metas é ter poucas idas ao banco, somas dentro do banco e uma memória só dentro de cada pedido.

## O que muda no orçamento por causa da conexão única

Cada instância da Vercel fala com o banco por uma conexão só, e o `postgres` não manda um comando antes de o anterior responder. As três leituras do saldo (NFR1.35) começam juntas na porta, por `Promise.all`: o teste com os dublês continua vendo as três começarem antes de qualquer uma terminar. Mas no banco elas rodam uma depois da outra. O tempo do saldo no servidor é a **soma** das leituras, e não a mais lenta delas.

Mantemos a conexão única. Subir o pool para 3 conexões daria paralelismo real só ao painel, e custaria 3 vezes mais clientes do pooler, de que o plano gratuito tem poucos, em todas as ações. Isso também mudaria a decisão NFR10.2 da primeira entrega. Fica como a primeira alternativa, se NFR1.32 falhar e antes do resumo guardado do ADR-012.

**Orçamento de `getMonthBalance` (36 meses, volume de referência, p95 no servidor):**

| Passo | Teto de desenho | Meta do requisito |
|---|---|---|
| `getStartingWealth` (feito antes, sequencial) | 30 ms | até 50 ms (NFR1.46) |
| Séries em atraso (`organizersWithSeriesBehind`, uma consulta; sem escrita no caso comum) | 20 ms | parte de NFR1.33 |
| `getMonthlyIncomeTotals` | 150 ms | até 200 ms (NFR1.46) |
| `getMyShareInputs` (`app.my_share_inputs`) | 300 ms | até 400 ms (NFR1.33) |
| `getMyShares` (`app.my_month_splits` + `app.my_left_month_splits`) | 380 ms | até 500 ms (NFR1.34) |
| Domínio (distribuição, percurso dos meses e conferências) | 100 ms | até 100 ms |
| **Total** | **980 ms** | **até 1 s (NFR1.32)** |

Os tetos de desenho são a divisão que cabe em 1 s. As metas dos requisitos continuam as que valem para cada leitura. O teste de NFR1.32 mede o total de verdade. Se ele passar de 1 s, a ordem é: (1) subir o pool para 3; (2) se ainda passar, o resumo guardado por mês (ADR-012).

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR1.32 | `getMonthBalance(month)` no caso de uso do PersonalBalance:<br>1. lê o patrimônio; sem ele, `NOT_FOUND`; com o mês antes do início, `VALIDATION month.beforeStart`, sem ler mais nada;<br>2. chama juntas, por `Promise.all`, as três leituras de `startMonth` a `month`;<br>3. entrega tudo ao domínio puro `computeMonthBalances(wealth, incomes, shareInputs, shares)`, que percorre os meses uma vez e devolve todos eles;<br>4. devolve o mês pedido.<br>O teste `tests/integration/u4-balance/performance.test.ts` mede o caminho inteiro (porta e banco) com o método de U1 a U3, logo depois da porta e antes das telas (B4). | ADR-012: o cálculo na leitura cabe no orçamento acima. A ordem de B4 dá o sinal antes de qualquer tela depender dele. |
| NFR1.33 | `app.my_share_inputs` (ver `security-design.md`) faz uma consulta só:<br>- as janelas de `private.my_membership_windows()` (poucas linhas, por `membership_person_status_idx` e `membership_exit_person_idx`);<br>- junta `app.transaction` por `organizer_id` e `occurred_on` no intervalo, que é exatamente a ordem de `transaction_organizer_list_idx`;<br>- agrupa por organizador, mês, categoria e regra.<br>A soma roda no banco e nada de RLS linha a linha entra, porque a função é `security definer`. Antes dela, a porta do Ledger faz o que já faz hoje: uma consulta acha os organizadores com série em atraso e só esses passam por `ensureMonth`. | U3 decidiu a função restrita (NFR1.23). A consulta lê por índice só os organizadores da pessoa. |
| NFR1.34 | `getMyShares(from, to)` chama `app.my_month_splits(from, to)` uma vez (e `app.my_left_month_splits` só quando a pessoa tem saídas; a porta sabe disso pelo próprio resultado vazio da janela). A função percorre organizadores e meses **dentro do banco**, chamando `app.month_split` para cada um. Com 3 organizadores e 36 meses, são 108 chamadas internas, sem nenhuma ida e volta entre `gru1` e `sa-east-1`. A porta do IncomeSplit garante as séries antes, pela mesma consulta de organizadores em atraso do Ledger. | Uma ida ao banco no lugar de 108. A regra da Divisão continua sendo só a de `app.month_split`. |
| NFR1.35 | O caso de uso dispara as três leituras antes de esperar qualquer uma. O teste de unidade com os dublês registra a ordem de início e fim e confere que há uma chamada de cada, seja qual for o número de meses e organizadores. | Requisito na porta; o banco serializa, como explicado acima. |
| NFR1.46 | `getMonthlyIncomeTotals(from, to)` continua sendo a consulta agrupada de U1 e U2 (`generate_series` dos meses com junção às fontes, aos ajustes e às entradas avulsas por `person_id`). `getStartingWealth` lê pela chave primária. | Já são uma consulta cada. |
| NFR1.36 | **Memória dentro do pedido.** O cálculo do mês fica numa função envolvida por `cache()` do React, `computeMonthFor(sessionId, month)`. Ela vale só durante a renderização de um pedido e não guarda nada entre pedidos, então NFR9.1 continua valendo. O bloco de saldo, `getMyMonthBreakdown`, o topo do organizador e a lista do mês usam o mesmo resultado: as leituras de NFR1.32 acontecem uma vez por pedido, não uma por bloco. `getMyMonthExpenses(month)` acrescenta só a lista do mês (NFR1.38 e NFR2.28), uma consulta por `transaction_organizer_list_idx` para os organizadores ativos. A distribuição de BR3.6 roda no domínio, sobre todos os gastos Divididos do mês. | Sem a memória, quatro blocos refariam as mesmas três leituras numa conexão só. |
| NFR1.37 | As Pendências são três leituras: `listMyPendingConfirmations` e `listMyRefusedExpenses` (as de U3, pelos índices parciais, até 100 cada) e `listWaitingSplits(from, to)`, que é `app.my_month_splits` filtrada em `waiting` com `isCaller`. As três vêm da memória do pedido quando o painel já as leu. `from` é o mês de início do saldo, ou o mês atual sem patrimônio (BR6.3). | Mesmas consultas de U3; a espera reaproveita a função de intervalo. |
| NFR1.38 | `getMonthExpenseTotals` ganha `outsideTotalCents` na mesma consulta agrupada (`sum(...) filter (where confirmation_status in ('pending','refused'))`), sem ida extra. `getMyOrganizerShare` usa a memória do pedido; no topo do organizador, fora do painel, lê o intervalo da pessoa uma vez, com o orçamento de NFR1.32. | Sem consulta nova por organizador. |
| NFR1.39 | O teste de plano `tests/integration/u4-balance/plans.test.ts` roda `EXPLAIN (FORMAT JSON)`, como o de U3, sobre três coisas: o corpo de `app.my_share_inputs` (como consulta com a sessão posta), a consulta de janelas e a lista do mês, com os 1.000 organizadores de fundo. Ele falha com `Seq Scan` em `app.transaction`, `app.recurring_series` ou `app.installment_purchase`. `app.membership_exit` tem índice por `(person_id, organizer_id)` desde a criação. | Mesmo método de U1 a U3. |
| NFR1.40 | **O painel na tela.** A página do painel é um Server Component com renderização por pedido (`dynamic = 'force-dynamic'`), e cada bloco fica num `Suspense` próprio, com o esqueleto do UiKit. A página **dispara o cálculo do mês antes de montar os blocos**: chama `computeMonthFor` sem esperar, para que as leituras do saldo sejam as primeiras na conexão. O seletor de mês e os títulos saem na primeira parte da resposta. O elemento do LCP é o valor do saldo final, no bloco de saldo.<br>**Medida:** o Lighthouse mobile em duas execuções, com a mesma mediana de 3 do `deliver.yml`:<br>(1) Na conferência de homologação, com a conta fixa. Antes do Lighthouse, o passo `scripts/seed-dashboard-reference.mjs` garante, de forma idempotente, o patrimônio com início há 36 meses e os 3 organizadores com cerca de 100 gastos por mês (ver `reliability-design.md` sobre a semente).<br>(2) No `npm run verify`, contra `next start` e o Supabase local com o volume de referência completo, montado pelo mesmo gerador SQL do teste de desempenho. | O primeiro byte não espera o saldo. O saldo pega a conexão antes dos outros blocos, e o LCP mede o bloco mais caro. |

## Como as metas são medidas

- **Servidor:** `tests/integration/u4-balance/performance.test.ts`, como em U1 a U3. O volume de Q1 é montado por SQL num `beforeAll`, depois vem `VACUUM ANALYZE`, e cada operação tem 10 aquecimentos e 100 medidas, com o p95 comparado à meta. Mede NFR1.32 (também com 60 meses, NFR1.42), NFR1.33, NFR1.34, NFR1.36, NFR1.37, NFR1.38 e NFR1.46. O tempo de cada passo do orçamento acima sai no relatório do CI, para mostrar qual leitura estourou.
- **Tela:** o Lighthouse de NFR1.40, nos dois lugares.
