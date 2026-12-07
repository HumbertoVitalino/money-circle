# Desenho de desempenho — U2 (ajuste do mês e entrada avulsa)

**Entradas:**
- `performance-requirements.md` (NFR1.10 a NFR1.14) e `tech-stack-decisions.md` de U2;
- `functional-spec.md` de U2 (F1 a F7);
- contratos 1, 11 e 15 de `contract-summary`;
- o código de U1:
  - `src/personal-income/infrastructure/income-source-repository.ts`, com `buildListSourcesQuery`, `buildListAmountsQuery`, `buildMonthTotalsQuery` e `lockMine`;
  - `withPersonTransaction` em `src/app/_server/`.

Não há cache. Cada leitura é feita na transação da pessoa, com RLS, e as metas vêm de poucas instruções por pedido e de índices certos (`scalability-design.md`).

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR1.10 | Abrir R4 faz três leituras na mesma transação da pessoa: **(a)** as fontes que valem no mês com o valor padrão em vigor (`buildListSourcesQuery` e `buildListAmountsQuery`, como em U1), mais um `left join` com `app.income_source_adjustment` na chave `(source_id, month)`; **(b)** as avulsas do mês, filtradas por `received_on` no intervalo `[primeiro dia, primeiro dia do mês seguinte)`; **(c)** `select * from app.my_month_split_targets($primeiroDiaDoMês)`. O domínio calcula `effectiveCents`, `splitIncomeCents` e `totalIncomeCents` (BR1.5, BR2.6). | Três instruções curtas, todas por índice; nada cresce com o histórico além das linhas do mês. |
| NFR1.11 | `saveMonthIncome` usa uma transação da pessoa com no máximo quatro instruções: `lockMine()` uma vez; uma leitura das fontes envolvidas com o valor padrão do mês (para BR1.2 e BR1.9); um `insert ... select from unnest($fontes, $valores) on conflict (source_id, month) do update` para as linhas ajustadas; um `delete ... where (source_id, month) in (...)` para as que voltam ao padrão. `addOneOff` é um `insert ... on conflict (person_id, idempotency_key) do nothing returning`, seguido de um `select` só quando o insert não devolve linha. `removeOneOff` é um `delete ... returning id`. | O número de instruções não cresce com o número de linhas de R4 (NFR1.18). |
| NFR1.12 | `buildMonthTotalsQuery` ganha o ajuste: o `lateral` do valor em vigor passa a ser `coalesce((select amount_cents from app.income_source_adjustment where source_id = s.id and month = m.month_start::date), a.amount_cents)`. Uma segunda consulta soma as avulsas por `date_trunc('month', received_on)` no intervalo `[from, to + 1 mês)`. O domínio junta as duas por mês. | A consulta das avulsas lê só o intervalo pelo índice `(person_id, received_on)`; a das fontes não muda de forma. |
| NFR1.13 | `app.person_month_incomes` ganha o `left join` do ajuste pela chave e o `coalesce` (corpo em `reliability-design.md`, D-01). `app.month_split` continua chamando-a uma vez por pedido. | O ajuste é uma busca por chave primária por (fonte, mês); não muda a ordem de grandeza. |
| NFR1.14 | O congelamento continua lendo as rendas numa instrução só pela mesma função (NFR1.7 de U1). | O ajuste entra pela mesma busca por chave. |

## Como as metas são medidas

- O teste `tests/integration/u2-income/performance.test.ts` monta o volume de referência de U2 com `generate_series`, numa transação de preparo, e roda `VACUUM ANALYZE`. Depois mede 10 aquecimentos e 100 chamadas de cada operação, como `tests/integration/u1-income/performance.test.ts`.
- O teste de NFR1.13 e NFR1.14 reaproveita o cenário de U1 e acrescenta os ajustes.
