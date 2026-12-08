# Desenho de observabilidade — U4 (patrimônio, saldo, painel e Pendências)

**Entradas:**
- `observability-requirements.md` de U4 (NFR7.18 a NFR7.21) e NFR7.17 de `security-requirements.md`;
- `rules.md` de U4 (BR1.1, BR4.1, BR4.6, BR8.3) e `functional-spec.md` (F1 a F5);
- o registrador de hoje: `src/platform/log/logger.ts` (lista fechada de campos, expressões `ROUTE` e `OUTCOME`) e `src/platform/log/observe.ts` (`observe` e `reportCount`, com a métrica gravada depois da resposta por `private.record_metric`);
- `docs/operacao/observabilidade.md`;
- `reliability-design.md` desta etapa (conferência das somas e `OVERFLOW`).

Continua a observabilidade de hoje: uma linha JSON por ação nos logs da Vercel, mais a métrica de duração por `private.record_metric`. U4 acrescenta códigos, quatro campos com validação própria e duas consultas. Nada de painel, alerta ou serviço novo.

## Decisões

| ID | Solução | Por quê |
|---|---|---|
| NFR7.18 | **Códigos novos.** A expressão `ROUTE` de `logger.ts` ganha os prefixos `starting_wealth`, `welcome`, `dashboard` e `balance`, e o comentário da lista ganha a linha de U4. Os códigos são constantes de `src/app/_server/personal-balance-use-cases.ts` (`BALANCE_ROUTES`), como `OVERVIEW_ROUTES`:<br>- `starting_wealth.set`: a ação `setStartingWealth` passa por `observe`; a linha leva `created` (verdadeiro na primeira gravação, falso na mudança), vindo do retorno de `app.set_my_starting_wealth`;<br>- `welcome.defer`: a ação `deferWelcome` passa por `observe`;<br>- `dashboard.read`: cada bloco do painel envolve a sua leitura em `observe`, com o campo `block` em `balance`, `organizers`, `categories`, `expenses` ou `pending`. Os blocos que vêm da memória do pedido também escrevem a sua linha, com a duração da espera.<br>**Campos novos de `LogEntry`:** `block` (só os cinco nomes acima), `created` (só booleano), `month` (só `YYYY-MM`) e `organizerIds` (só UUIDs, até 20). `sanitizeLogEntry` descarta o campo cujo valor não passa na validação, como faz com os outros. Nenhum campo aceita número além de `durationMs` e `count`. | Mesmo registrador, mesma lista fechada; o campo novo só existe com o formato que se espera. |
| NFR7.19 | **Conta que não fecha.** Quando a conferência de NFR3.26 encontra diferença, ou `computeMonthBalances` devolve `OVERFLOW` (NFR3.24), o caso de uso escreve uma linha de nível `error` com o código `balance.sum_mismatch` ou `balance.overflow`, `outcome` `unexpected`, `errorType` `BalanceSumMismatch` ou `BalanceOverflow`, `month` e `organizerIds` (os organizadores do mês), sem valores. Depois, lança `UnexpectedError` com o `correlationId` do pedido, e os blocos que dependem do cálculo mostram o erro com [Tentar de novo] (NFR3.32). O teste do handler força cada caso nos dublês e confere a linha e a tela. | O defeito aparece no registro e na tela, nunca como um número errado. |
| NFR7.20 | **Resultados.** `outcome` usa os valores que `OUTCOME` aceita hoje: `ok`, `VALIDATION`, `NOT_FOUND` e `unexpected`. Eles correspondem aos `ok`, `validation`, `not_found` e `unexpected` do requisito, escritos com os códigos de `DomainError` em maiúsculas, como nas ações de U1 a U3. `VALIDATION`: valor fora de 0 a 9.999.999.999, `month.beforeStart` e `month.invalid`. `NOT_FOUND`: leitura do saldo sem patrimônio. `unexpected`: qualquer exceção, inclusive 42501 e 22023 vindos do banco, que não deveriam acontecer por um caminho do produto. O teste dos handlers cobre cada caso. | Os registros e as consultas de hoje já usam esses valores; um formato em minúsculas só para U4 dividiria as consultas. |
| NFR7.21 | **Consultas da operação.** `docs/operacao/observabilidade.md` ganha: os códigos novos na tabela de códigos; a consulta dos logs da Vercel com `route` começando por `dashboard.` agrupada por `block` e `outcome`, com a taxa de `unexpected` por bloco; a consulta de `route` `balance.sum_mismatch` e `balance.overflow` (qualquer ocorrência é um defeito a investigar); e a consulta de `private.record_metric` com o p95 de `dashboard.read` por dia, para comparar com NFR1.32 e NFR1.40. Sem painel e sem alerta novos. | Mesmo jeito de operar de U1 a U3. |

## O que um bloco do painel registra

```mermaid
flowchart LR
  A[Pedido do painel] --> B[computeMonthFor<br/>memória do pedido]
  B --> C{Somas fecham?}
  C -- sim --> D[dashboard.read<br/>block, ok]
  C -- não --> E[balance.sum_mismatch<br/>month, organizerIds]
  E --> F[dashboard.read<br/>block, unexpected]
  A --> G[Lista e Pendências<br/>leituras próprias]
  G --> H[dashboard.read<br/>block, outcome]
```

Em texto:
1. O pedido do painel começa o cálculo do mês, guardado na memória do pedido.
2. Se as somas fecham, cada bloco que usa o cálculo registra `dashboard.read` com o seu `block` e `ok`.
3. Se não fecham, sai uma linha `balance.sum_mismatch` com o mês e os organizadores, e cada bloco que depende do cálculo registra `dashboard.read` com `unexpected`.
4. A lista do mês e as Pendências têm leituras próprias e registram `dashboard.read` com o resultado delas, sem depender do cálculo.
