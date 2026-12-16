# Desenho de desempenho — U1 (fatia fina: renda do perfil na Divisão)

**Entradas:**
- `performance-requirements.md` (NFR1.1 a NFR1.5) e `scalability-requirements.md` de U1;
- `functional-spec.md` (F5, F7 e F10) de U1;
- contratos 1 e 11 de `contract-summary`;
- as respostas Q1 e Q2 de `nfr-design-questions.md`.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR1.1 | `app.month_split` chama a função interna `app.person_month_incomes(pessoas[], mês_inicial, mês_final)` uma vez, para todos os membros ativos e só o mês pedido. O total dividido continua vindo da consulta agregada do Ledger. Nada de cache: a Divisão é lida de novo a cada abertura. | Uma instrução para todas as rendas; um cache precisaria ser invalidado a cada mudança de fonte, e a meta já é atingida sem ele. |
| NFR1.2 | A lista de fontes e a renda do mês saem de duas leituras pela porta `PersonalIncomePortV1`, ambas pela transação da pessoa no servidor e com RLS: (1) fontes da pessoa com o valor em vigor; (2) soma do mês. As duas usam os índices de NFR1.6. | Poucas linhas por pessoa (até 40 fontes); RLS filtra pela pessoa sem custo extra. |
| NFR1.3 | Cada escrita (criar, mudar, encerrar, excluir) é uma transação curta: trava o perfil (Q1), valida e grava uma ou duas linhas. | A trava só dura a transação da própria pessoa; não há espera por outras pessoas, salvo um congelamento em curso. |
| NFR1.4 | O congelamento faz tudo em instruções de conjunto: trava os perfis dos participantes em ordem de id, lê os meses candidatos e os totais divididos de uma vez, chama `app.person_month_incomes` uma vez para todos os participantes e o intervalo inteiro, e grava os meses congelados e as cotas com `insert ... select`. | Mantém o tempo quase independente de meses e de membros (NFR1.7). |
| NFR1.5 | O registro rápido perde a escolha entre entrada e saída. Nenhuma leitura nova entra no caminho dele. | O caminho fica menor que o de hoje. |

## Esboço da função interna (Q2)

```sql
-- interna: revoke all de public, anon, authenticated; só as funções restritas chamam
create function app.person_month_incomes(p_people uuid[], p_from date, p_to date)
returns table (person_id uuid, month date, income_cents bigint)
-- para cada pessoa e mês do intervalo: soma, das fontes vigentes no mês,
-- o valor da linha com o maior from_month <= mês (BR1.5, BR1.9)
```

## Orçamento de tempo (servidor, p95)

| Caminho | Meta | Partes |
|---|---|---|
| Aba Divisão | 400 ms | conferência de membro + rendas (uma instrução) + total dividido + cotas |
| Perfil > Rendimentos | 300 ms | duas leituras com RLS |
| Escrita de fonte | 300 ms | trava do perfil + validação + uma ou duas gravações |
| Congelamento | +1 s na saída | travas + candidatos + rendas (uma instrução) + gravações em conjunto |

## Como medir

Os testes de desempenho ficam no conjunto de integração (`tests/integration/u1-income/`, nome a confirmar no plano de código), contra o Supabase local do `npm run verify`: 10 aquecimentos, 100 medidas e o p95 como o 95º menor tempo. O cenário de NFR1.1 e NFR1.4 é criado por um gerador de dados do próprio teste (10 membros, 20 fontes cada, 24 mudanças por fonte, 10.000 lançamentos, organizador criado há 36 meses).
